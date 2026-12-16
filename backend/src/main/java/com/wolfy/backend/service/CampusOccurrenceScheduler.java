package com.wolfy.backend.service;

import com.wolfy.backend.domain.College;
import com.wolfy.backend.repository.CollegeRepository;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Periodically materializes upcoming recurring campus slot occurrences idempotently.
 */
@Component
public class CampusOccurrenceScheduler {

    private static final Logger log = LoggerFactory.getLogger(CampusOccurrenceScheduler.class);

    private final CollegeRepository collegeRepository;
    private final CampusDeliveryOperationsService operationsService;
    private final boolean enabled;
    private final int horizonDays;

    public CampusOccurrenceScheduler(
            CollegeRepository collegeRepository,
            CampusDeliveryOperationsService operationsService,
            @Value("${wolfy.campus.scheduler.enabled:true}") boolean enabled,
            @Value("${wolfy.campus.scheduler.horizon-days:7}") int horizonDays) {
        this.collegeRepository = collegeRepository;
        this.operationsService = operationsService;
        this.enabled = enabled;
        this.horizonDays = horizonDays;
    }

    @Scheduled(fixedDelayString = "${wolfy.campus.scheduler.interval-ms:300000}", initialDelayString = "15000")
    public void generateUpcomingOccurrencesForAllColleges() {
        if (!enabled) {
            return;
        }
        List<College> colleges = collegeRepository.findAllByOrderByNameAsc();
        for (College college : colleges) {
            try {
                operationsService.generateUpcomingOccurrences(college, horizonDays);
            } catch (Exception ex) {
                log.warn("Failed generating occurrences for college {}: {}", college.getId(), ex.getMessage());
            }
        }
    }
}
