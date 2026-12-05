package ca.dal.peerwork.service;

import ca.dal.peerwork.exception.ProfileExceptions.UnknownTagException;
import ca.dal.peerwork.tag.Interest;
import ca.dal.peerwork.tag.InterestRepository;
import ca.dal.peerwork.tag.Skill;
import ca.dal.peerwork.tag.SkillRepository;
import ca.dal.peerwork.tag.UserInterest;
import ca.dal.peerwork.tag.UserInterestRepository;
import ca.dal.peerwork.tag.UserSkill;
import ca.dal.peerwork.tag.UserSkillRepository;
import ca.dal.peerwork.tag.dto.TagDto;
import ca.dal.peerwork.tag.dto.TagOptionsResponse;
import java.util.Arrays;
import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Stream;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * US-05: the single source of interest and expertise tags. Profiles, postings
 * and filters all read from here so matching uses the same tag set (AC3).
 */
@Service
public class TagService {

    private final InterestRepository interestRepository;
    private final SkillRepository skillRepository;
    private final UserInterestRepository userInterestRepository;
    private final UserSkillRepository userSkillRepository;

    public TagService(
            InterestRepository interestRepository,
            SkillRepository skillRepository,
            UserInterestRepository userInterestRepository,
            UserSkillRepository userSkillRepository) {
        this.interestRepository = interestRepository;
        this.skillRepository = skillRepository;
        this.userInterestRepository = userInterestRepository;
        this.userSkillRepository = userSkillRepository;
    }

    /** AC1: every tag a student can pick from. */
    @Transactional(readOnly = true)
    public TagOptionsResponse options() {
        return new TagOptionsResponse(interestOptions(), skillOptions());
    }

    /**
     * Adds a student's own interest to the shared list (US-05). An existing tag
     * with the same name in any letter case is reused, so the list stays unique.
     */
    @Transactional
    public TagDto addInterest(String rawName) {
        String name = normalize(rawName);
        Optional<Interest> existing = interestRepository.findByNameIgnoreCase(name);
        Interest interest = existing.orElseGet(() -> interestRepository.save(new Interest(name)));
        return TagDto.from(interest);
    }

    /** Same as {@link #addInterest} for expertise tags. */
    @Transactional
    public TagDto addSkill(String rawName) {
        String name = normalize(rawName);
        Optional<Skill> existing = skillRepository.findByNameIgnoreCase(name);
        Skill skill = existing.orElseGet(() -> skillRepository.save(new Skill(name)));
        return TagDto.from(skill);
    }

    @Transactional(readOnly = true)
    public List<TagDto> interestsOf(Long userId) {
        List<UserInterest> links = userInterestRepository.findByUserIdOrderByInterestNameAsc(userId);
        return links.stream().map(link -> TagDto.from(link.getInterest())).toList();
    }

    @Transactional(readOnly = true)
    public List<TagDto> skillsOf(Long userId) {
        List<UserSkill> links = userSkillRepository.findByUserIdOrderBySkillNameAsc(userId);
        return links.stream().map(link -> TagDto.from(link.getSkill())).toList();
    }

    @Transactional(readOnly = true)
    public boolean hasInterests(Long userId) {
        return userInterestRepository.existsByUserId(userId);
    }

    /**
     * US-21: ids of the students whose interest or skill tags include any of
     * these names, e.g. a posting's domain and skill needed. Letter case and
     * extra spaces are ignored; empty names match nobody.
     */
    @Transactional(readOnly = true)
    public Set<Long> usersTaggedWith(String... names) {
        List<String> keys = tagKeys(names);
        if (keys.isEmpty()) {
            return Set.of();
        }
        Set<Long> userIds = new LinkedHashSet<>(userInterestRepository.findUserIdsByInterestNames(keys));
        userIds.addAll(userSkillRepository.findUserIdsBySkillNames(keys));
        return userIds;
    }

    /** Replaces the user's tags; unknown ids are rejected before anything changes. */
    @Transactional
    public void replaceUserTags(Long userId, Set<Long> interestIds, Set<Long> skillIds) {
        List<Interest> interests = findAll(interestRepository.findAllById(interestIds), interestIds);
        List<Skill> skills = findAll(skillRepository.findAllById(skillIds), skillIds);

        userInterestRepository.deleteByUserId(userId);
        userSkillRepository.deleteByUserId(userId);
        userInterestRepository.saveAll(interestLinks(userId, interests));
        userSkillRepository.saveAll(skillLinks(userId, skills));
    }

    private static List<UserInterest> interestLinks(Long userId, List<Interest> interests) {
        return interests.stream().map(interest -> new UserInterest(userId, interest)).toList();
    }

    private static List<UserSkill> skillLinks(Long userId, List<Skill> skills) {
        return skills.stream().map(skill -> new UserSkill(userId, skill)).toList();
    }

    /** Lower-cased, normalized, distinct names; nulls and blanks are dropped so they match nobody. */
    private static List<String> tagKeys(String... names) {
        Stream<String> present = Arrays.stream(names).filter(Objects::nonNull);
        return present.map(TagService::tagKey).filter(key -> !key.isEmpty()).distinct().toList();
    }

    private static String tagKey(String name) {
        return normalize(name).toLowerCase(Locale.ROOT);
    }

    /** Trims and collapses inner whitespace: "  Machine   Learning " -> "Machine Learning". */
    private static String normalize(String name) {
        return name.trim().replaceAll("\\s+", " ");
    }

    private List<TagDto> interestOptions() {
        List<Interest> interests = interestRepository.findAllByOrderByNameAsc();
        return interests.stream().map(TagDto::from).toList();
    }

    private List<TagDto> skillOptions() {
        List<Skill> skills = skillRepository.findAllByOrderByNameAsc();
        return skills.stream().map(TagDto::from).toList();
    }

    private static <T> List<T> findAll(List<T> found, Collection<Long> requested) {
        if (found.size() != requested.size()) {
            throw new UnknownTagException();
        }
        return found;
    }
}
