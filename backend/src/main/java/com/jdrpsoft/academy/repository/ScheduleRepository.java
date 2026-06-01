package com.jdrpsoft.academy.repository;

import java.time.LocalTime;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.jdrpsoft.academy.entity.CourseEntity;
import com.jdrpsoft.academy.entity.ScheduleEntity;

public interface ScheduleRepository extends JpaRepository<ScheduleEntity, Long> {
    List<ScheduleEntity> findByCourse(CourseEntity course);
    boolean existsByCourseAndDayOfWeek(CourseEntity course, String dayOfWeek);
    boolean existsByCourseAndDayOfWeekAndClassType(CourseEntity course, String dayOfWeek, String classType);

    @Query("""
            SELECT s FROM ScheduleEntity s
            WHERE s.course IN :courses
              AND s.classType = 'online'
              AND s.dayOfWeek = :dayOfWeek
              AND s.startTime <= :currentTime
              AND s.endTime >= :currentTime
            """)
    List<ScheduleEntity> findActiveOnlineSchedules(
            @Param("courses") List<CourseEntity> courses,
            @Param("dayOfWeek") String dayOfWeek,
            @Param("currentTime") LocalTime currentTime
    );
}
