package com.wolfy.backend.api;

import com.wolfy.backend.api.dto.AuthResponses.CollegeSummary;
import com.wolfy.backend.repository.CollegeRepository;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/public/colleges")
public class PublicCollegeController {

    private final CollegeRepository collegeRepository;

    public PublicCollegeController(CollegeRepository collegeRepository) {
        this.collegeRepository = collegeRepository;
    }

    @GetMapping
    public List<CollegeSummary> listColleges() {
        return collegeRepository.findAllByOrderByNameAsc()
                .stream()
                .map(CollegeSummary::from)
                .toList();
    }
}
