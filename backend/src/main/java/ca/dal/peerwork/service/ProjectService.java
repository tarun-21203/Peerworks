package ca.dal.peerwork.service;

import ca.dal.peerwork.application.Application;
import ca.dal.peerwork.application.ApplicationRepository;
import ca.dal.peerwork.application.ApplicationStatus;
import ca.dal.peerwork.exception.DomainExceptions.ApplicationNotFoundException;
import ca.dal.peerwork.exception.DomainExceptions.BookingConflictException;
import ca.dal.peerwork.exception.DomainExceptions.BookingNeedsAcceptedApplicationException;
import ca.dal.peerwork.exception.DomainExceptions.BookingNotFoundException;
import ca.dal.peerwork.exception.DomainExceptions.ProjectAccessDeniedException;
import ca.dal.peerwork.project.Booking;
import ca.dal.peerwork.project.BookingRepository;
import ca.dal.peerwork.project.BookingStatus;
import ca.dal.peerwork.project.dto.BookingDto;
import ca.dal.peerwork.project.dto.ProjectDto;
import ca.dal.peerwork.project.dto.ProposeBookingRequest;
import ca.dal.peerwork.user.User;
import java.util.EnumSet;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** US-32: bookings between a poster and the applicant they accepted, and the project they share. */
@Service
@Transactional
public class ProjectService {

    static final String BOOKING_PROPOSED = "BOOKING_PROPOSED";
    static final String BOOKING_DECLINED = "BOOKING_DECLINED";

    private static final EnumSet<BookingStatus> LIVE = EnumSet.of(BookingStatus.PROPOSED, BookingStatus.CONFIRMED);

    private final ApplicationRepository applicationRepository;
    private final BookingRepository bookingRepository;
    private final NotificationService notificationService;

    public ProjectService(
            ApplicationRepository applicationRepository,
            BookingRepository bookingRepository,
            NotificationService notificationService) {
        this.applicationRepository = applicationRepository;
        this.bookingRepository = bookingRepository;
        this.notificationService = notificationService;
    }

    @Transactional(readOnly = true)
    public ProjectDto getProject(Long applicationId, Long userId) {
        Application application = requireProjectMember(applicationId, userId);
        Booking booking = bookingRepository.findFirstByApplicationIdOrderByIdDesc(applicationId).orElse(null);
        return new ProjectDto(
                application.getId(),
                application.getPosting().getId(),
                application.getPosting().getTitle(),
                poster(application).getName(),
                application.getApplicant().getName(),
                isPoster(application, userId) ? "POSTER" : "APPLICANT",
                projectStatus(booking),
                booking == null ? null : toDto(booking));
    }

    /** AC1: only the poster, only once they accepted this applicant, one live booking at a time. */
    public BookingDto proposeBooking(Long applicationId, ProposeBookingRequest request, Long posterId) {
        Application application = applicationRepository.findByIdForUpdate(applicationId)
                .orElseThrow(() -> new ApplicationNotFoundException(applicationId));
        if (!isPoster(application, posterId)) {
            throw new ProjectAccessDeniedException();
        }
        if (application.getStatus() != ApplicationStatus.ACCEPTED) {
            throw new BookingNeedsAcceptedApplicationException();
        }
        if (bookingRepository.existsByApplicationIdAndStatusIn(applicationId, LIVE)) {
            throw new BookingConflictException(
                    "This project already has a booking that is waiting for an answer or confirmed.");
        }
        Booking booking = bookingRepository.save(
                new Booking(application, request.scope().trim(), request.dueDate(), request.amount()));
        notificationService.createNotification(
                application.getApplicant(),
                BOOKING_PROPOSED,
                poster(application).getName() + " sent you a booking to confirm for \""
                        + application.getPosting().getTitle() + "\"",
                applicationId);
        return toDto(booking);
    }

    /** AC2: the accepted applicant confirms; the project is then in progress. */
    public BookingDto confirmBooking(Long bookingId, Long applicantId) {
        Booking booking = proposedBookingFor(bookingId, applicantId);
        booking.setStatus(BookingStatus.CONFIRMED);
        return toDto(booking);
    }

    /** AC3: the accepted applicant declines; the poster hears and can send a new one. */
    public BookingDto declineBooking(Long bookingId, Long applicantId) {
        Booking booking = proposedBookingFor(bookingId, applicantId);
        booking.setStatus(BookingStatus.DECLINED);
        Application application = booking.getApplication();
        notificationService.createNotification(
                poster(application),
                BOOKING_DECLINED,
                application.getApplicant().getName() + " declined the booking for \""
                        + application.getPosting().getTitle() + "\"",
                application.getId());
        return toDto(booking);
    }

    /** The application, if the user is its poster or its accepted applicant. */
    Application requireProjectMember(Long applicationId, Long userId) {
        Application application = applicationRepository.findById(applicationId)
                .orElseThrow(() -> new ApplicationNotFoundException(applicationId));
        boolean member = isPoster(application, userId) || isApplicant(application, userId);
        if (!member || application.getStatus() != ApplicationStatus.ACCEPTED) {
            throw new ProjectAccessDeniedException();
        }
        return application;
    }

    boolean isApplicant(Application application, Long userId) {
        return userId != null && userId.equals(application.getApplicant().getId());
    }

    private boolean isPoster(Application application, Long userId) {
        return userId != null && userId.equals(poster(application).getId());
    }

    private Booking proposedBookingFor(Long bookingId, Long applicantId) {
        Booking booking = bookingRepository.findById(bookingId)
                .orElseThrow(() -> new BookingNotFoundException(bookingId));
        if (!isApplicant(booking.getApplication(), applicantId)) {
            throw new ProjectAccessDeniedException();
        }
        if (booking.getStatus() != BookingStatus.PROPOSED) {
            throw new BookingConflictException("This booking has already been answered.");
        }
        return booking;
    }

    private static User poster(Application application) {
        return application.getPosting().getPoster();
    }

    private static String projectStatus(Booking booking) {
        if (booking == null) {
            return "AWAITING_BOOKING";
        }
        return switch (booking.getStatus()) {
            case CONFIRMED -> "IN_PROGRESS";
            case PROPOSED -> "BOOKING_PROPOSED";
            case DECLINED -> "AWAITING_BOOKING";
        };
    }

    private static BookingDto toDto(Booking booking) {
        return new BookingDto(
                booking.getId(),
                booking.getScope(),
                booking.getDueDate(),
                booking.getAmount(),
                booking.getStatus().name(),
                booking.getCreatedAt());
    }
}
