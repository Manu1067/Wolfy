package com.wolfy.backend;

import static org.assertj.core.api.Assertions.assertThat;

import com.wolfy.backend.service.FlexibleOffSlotService;
import java.math.BigDecimal;
import org.junit.jupiter.api.Test;

/** Unit tests for the individual (never combined) strictly-above-₹2,000 Flexible Off-Slot rule. */
class OffSlotIndividualThresholdTests {

    private static final BigDecimal LIMIT = new BigDecimal("2000.00");

    private static boolean eligible(String amount) {
        return FlexibleOffSlotService.isIndividuallyEligible(new BigDecimal(amount), LIMIT);
    }

    @Test
    void rejectsAtOrBelowTwoThousand() {
        assertThat(eligible("500")).isFalse();
        assertThat(eligible("1500")).isFalse();
        assertThat(eligible("1999")).isFalse();
        assertThat(eligible("2000")).isFalse();
        assertThat(eligible("2000.00")).isFalse();
    }

    @Test
    void acceptsStrictlyAboveTwoThousand() {
        assertThat(eligible("2000.01")).isTrue();
        assertThat(eligible("2001")).isTrue();
        assertThat(eligible("2500")).isTrue();
    }

    @Test
    void twoStudentsAtElevenHundredDoNotQualifyByCombining() {
        BigDecimal studentA = new BigDecimal("1100");
        BigDecimal studentB = new BigDecimal("1100");
        assertThat(studentA.add(studentB)).isGreaterThan(LIMIT); // combined 2,200 is irrelevant
        assertThat(FlexibleOffSlotService.isIndividuallyEligible(studentA, LIMIT)).isFalse();
        assertThat(FlexibleOffSlotService.isIndividuallyEligible(studentB, LIMIT)).isFalse();
    }

    @Test
    void missingSubtotalIsNotEligible() {
        assertThat(FlexibleOffSlotService.isIndividuallyEligible(null, LIMIT)).isFalse();
    }
}
