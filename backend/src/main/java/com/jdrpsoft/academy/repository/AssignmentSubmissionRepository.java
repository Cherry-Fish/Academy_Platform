package com.jdrpsoft.academy.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.jdrpsoft.academy.entity.AssignmentEntity;
import com.jdrpsoft.academy.entity.AssignmentSubmissionEntity;
import com.jdrpsoft.academy.entity.UserEntity;

public interface AssignmentSubmissionRepository extends JpaRepository<AssignmentSubmissionEntity, Long> {

    @Query("SELECT s FROM AssignmentSubmissionEntity s JOIN FETCH s.assignment JOIN FETCH s.student " +
           "WHERE s.student = :student ORDER BY s.submittedAt DESC")
    List<AssignmentSubmissionEntity> findByStudentWithDetails(@Param("student") UserEntity student);

    @Query("SELECT s FROM AssignmentSubmissionEntity s WHERE s.student = :student AND s.assignment = :assignment ORDER BY s.submittedAt DESC LIMIT 1")
    Optional<AssignmentSubmissionEntity> findByStudentAndAssignment(@Param("student") UserEntity student, @Param("assignment") AssignmentEntity assignment);

    @Query("SELECT s FROM AssignmentSubmissionEntity s JOIN FETCH s.student " +
           "WHERE s.assignment = :assignment ORDER BY s.submittedAt DESC")
    List<AssignmentSubmissionEntity> findByAssignmentWithStudent(@Param("assignment") AssignmentEntity assignment);

    @Query("SELECT s FROM AssignmentSubmissionEntity s JOIN FETCH s.assignment JOIN FETCH s.student " +
           "ORDER BY s.submittedAt DESC")
    List<AssignmentSubmissionEntity> findAllWithDetails();

    void deleteByStudent(UserEntity student);

    @Modifying
    @Query("DELETE FROM AssignmentSubmissionEntity s WHERE s.assignment.id = :assignmentId")
    void deleteByAssignmentId(@Param("assignmentId") Long assignmentId);
}
