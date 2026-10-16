package ca.dal.peerwork.tag;

import jakarta.persistence.Entity;
import jakarta.persistence.Table;

/** Expertise tag, e.g. "React". */
@Entity
@Table(name = "skills")
public class Skill extends Tag {

    protected Skill() {}

    public Skill(String name) {
        super(name);
    }
}
