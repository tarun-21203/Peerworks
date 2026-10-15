package ca.dal.peerwork.tag;

import jakarta.persistence.Entity;
import jakarta.persistence.Table;

/** Interest tag, e.g. "Web Development". Drives posting matches. */
@Entity
@Table(name = "interests")
public class Interest extends Tag {

    protected Interest() {}

    public Interest(String name) {
        super(name);
    }
}
