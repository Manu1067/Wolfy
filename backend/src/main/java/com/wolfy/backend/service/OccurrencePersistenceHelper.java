package com.wolfy.backend.service;

import com.wolfy.backend.domain.CampusDeliverySlot;
import com.wolfy.backend.domain.CampusPickupPoint;
import com.wolfy.backend.domain.CampusSlotException;
import com.wolfy.backend.domain.CampusSlotOccurrence;
import com.wolfy.backend.domain.CampusSlotType;
import com.wolfy.backend.domain.College;
import com.wolfy.backend.domain.PlatformOrderingConfig;
import com.wolfy.backend.domain.SlotOccurrenceStatus;
import com.wolfy.backend.repository.CampusDeliverySlotRepository;
import com.wolfy.backend.repository.CampusPickupPointRepository;
import com.wolfy.backend.repository.CampusSlotOccurrenceRepository;
import com.wolfy.backend.repository.CollegeRepository;
import com.wolfy.backend.repository.PlatformOrderingConfigRepository;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.UUID;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Commits college ordering defaults and individual slot occurrences inside isolated REQUIRES_NEW
 * transactions using fresh entity references so concurrent generation and caller transactions
 * never fail with transient-property or duplicate-key errors.
 */
@Component
public class OccurrencePersistenceHelper {

    private static final String DEFAULT_CONFIG_KEY = "DEFAULT";

    private final CollegeRepository collegeRepository;
    private final PlatformOrderingConfigRepository configRepository;
    private final CampusPickupPointRepository pickupPointRepository;
    private final CampusDeliverySlotRepository slotRepository;
    private final CampusSlotOccurrenceRepository occurrenceRepository;

    public OccurrencePersistenceHelper(
            CollegeRepository collegeRepository,
            PlatformOrderingConfigRepository configRepository,
            CampusPickupPointRepository pickupPointRepository,
            CampusDeliverySlotRepository slotRepository,
            CampusSlotOccurrenceRepository occurrenceRepository) {
        this.collegeRepository = collegeRepository;
        this.configRepository = configRepository;
        this.pickupPointRepository = pickupPointRepository;
        this.slotRepository = slotRepository;
        this.occurrenceRepository = occurrenceRepository;
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public PlatformOrderingConfig loadOrCreatePlatformConfigCommitted() {
        return configRepository.findById(DEFAULT_CONFIG_KEY).orElseGet(() -> {
            PlatformOrderingConfig fresh = new PlatformOrderingConfig();
            fresh.setConfigKey(DEFAULT_CONFIG_KEY);
            try {
                return configRepository.saveAndFlush(fresh);
            } catch (DataIntegrityViolationException concurrent) {
                return configRepository.findById(DEFAULT_CONFIG_KEY).orElseThrow(() -> concurrent);
            }
        });
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void ensureCollegeDefaultsCommitted(UUID collegeId) {
        College college = collegeRepository.findById(collegeId).orElse(null);
        if (college == null) {
            return;
        }
        PlatformOrderingConfig config = loadOrCreatePlatformConfigCommitted();

        if (pickupPointRepository.findAllByCollegeIdOrderByDefaultPointDescNameAsc(collegeId).isEmpty()) {
            CampusPickupPoint primary = new CampusPickupPoint();
            primary.setCollege(college);
            String label = college.getDeliveryPoint() != null && !college.getDeliveryPoint().isBlank()
                    ? college.getDeliveryPoint().trim()
                    : "Main Campus Gate";
            primary.setName(label);
            primary.setLandmarkDetails("Primary designated campus drop point for " + college.getName());
            primary.setDefaultPoint(true);
            primary.setActive(true);
            try {
                pickupPointRepository.saveAndFlush(primary);
            } catch (DataIntegrityViolationException ignored) {
                // Concurrent thread already provisioned pickup point
            }
        }

        if (slotRepository.findAllByCollegeIdOrderBySlotTypeAscStartTimeAsc(collegeId).isEmpty()) {
            try {
                CampusDeliverySlot lunch = new CampusDeliverySlot();
                lunch.setCollege(college);
                lunch.setSlotCode("LUNCH_DEFAULT");
                lunch.setSlotName("Lunch Delivery Slot");
                lunch.setSlotType(CampusSlotType.SCHEDULED_SLOT);
                lunch.setStartTime(config.getDefaultLunchStart());
                lunch.setEndTime(config.getDefaultLunchEnd());
                lunch.setCutoffMinutesBefore(30);
                lunch.setBaseDeliveryFeeInr(config.getDefaultScheduledDeliveryFeeInr());
                lunch.setVerifiedStudentDeliveryFeeInr(config.getDefaultVerifiedStudentDeliveryFeeInr());
                lunch.setVerifiedStudentDiscountPct(config.getDefaultVerifiedStudentDiscountPct());
                lunch.setActive(true);
                slotRepository.saveAndFlush(lunch);

                CampusDeliverySlot evening = new CampusDeliverySlot();
                evening.setCollege(college);
                evening.setSlotCode("EVENING_DEFAULT");
                evening.setSlotName("Evening Delivery Slot");
                evening.setSlotType(CampusSlotType.SCHEDULED_SLOT);
                evening.setStartTime(config.getDefaultEveningStart());
                evening.setEndTime(config.getDefaultEveningEnd());
                evening.setCutoffMinutesBefore(30);
                evening.setBaseDeliveryFeeInr(config.getDefaultScheduledDeliveryFeeInr());
                evening.setVerifiedStudentDeliveryFeeInr(config.getDefaultVerifiedStudentDeliveryFeeInr());
                evening.setVerifiedStudentDiscountPct(config.getDefaultVerifiedStudentDiscountPct());
                evening.setActive(true);
                slotRepository.saveAndFlush(evening);

                CampusDeliverySlot offSlot = new CampusDeliverySlot();
                offSlot.setCollege(college);
                offSlot.setSlotCode("OFF_SLOT_DEFAULT");
                offSlot.setSlotName("Flexible Off-Slot Delivery");
                offSlot.setSlotType(CampusSlotType.FLEXIBLE_OFF_SLOT);
                offSlot.setStartTime(LocalTime.of(9, 0));
                offSlot.setEndTime(LocalTime.of(22, 0));
                offSlot.setCutoffMinutesBefore(45);
                offSlot.setBaseDeliveryFeeInr(config.getDefaultOffSlotDeliveryFeeInr());
                offSlot.setVerifiedStudentDeliveryFeeInr(config.getDefaultOffSlotDeliveryFeeInr());
                offSlot.setVerifiedStudentDiscountPct(BigDecimal.ZERO);
                offSlot.setOffSlotThresholdInr(config.getDefaultOffSlotDemandThresholdInr());
                offSlot.setActive(true);
                slotRepository.saveAndFlush(offSlot);
            } catch (DataIntegrityViolationException ignored) {
                // Concurrent thread already provisioned slots
            }
        }
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public CampusSlotOccurrence findOrCreateOccurrence(
            UUID collegeId,
            UUID slotId,
            UUID pickupPointId,
            LocalDate deliveryDate,
            ZoneId zoneId,
            CampusSlotException matchingException) {
        return occurrenceRepository
                .findByCollegeIdAndSlotIdAndDeliveryDate(collegeId, slotId, deliveryDate)
                .orElseGet(() -> {
                    College collegeRef = collegeRepository.getReferenceById(collegeId);
                    CampusDeliverySlot slot = slotRepository.findById(slotId).orElseThrow();
                    CampusPickupPoint pickupRef = pickupPointRepository.getReferenceById(pickupPointId);

                    CampusSlotOccurrence occ = new CampusSlotOccurrence();
                    occ.setCollege(collegeRef);
                    occ.setSlot(slot);
                    occ.setPickupPoint(pickupRef);
                    occ.setDeliveryDate(deliveryDate);
                    occ.setSlotCodeSnapshot(slot.getSlotCode());
                    occ.setSlotNameSnapshot(slot.getSlotName());
                    occ.setSlotType(slot.getSlotType());
                    occ.setStartTime(slot.getStartTime());
                    occ.setEndTime(slot.getEndTime());
                    occ.setTimezone(zoneId.getId());
                    Instant cutoff = ZonedDateTime.of(deliveryDate, slot.getStartTime(), zoneId)
                            .minusMinutes(slot.getCutoffMinutesBefore())
                            .toInstant();
                    occ.setCutoffAt(cutoff);
                    if (matchingException != null) {
                        occ.setStatus(SlotOccurrenceStatus.CLOSED);
                        occ.setClosureReason(matchingException.getExceptionType() + ": " + matchingException.getReason());
                        occ.setClosedBy(matchingException.getCreatedBy());
                        occ.setClosedAt(Instant.now());
                    } else {
                        occ.setStatus(SlotOccurrenceStatus.OPEN);
                    }
                    try {
                        return occurrenceRepository.saveAndFlush(occ);
                    } catch (DataIntegrityViolationException concurrentInsert) {
                        return occurrenceRepository
                                .findByCollegeIdAndSlotIdAndDeliveryDate(collegeId, slotId, deliveryDate)
                                .orElseThrow(() -> concurrentInsert);
                    }
                });
    }
}
