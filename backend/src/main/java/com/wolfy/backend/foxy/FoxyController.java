package com.wolfy.backend.foxy;

import com.wolfy.backend.api.dto.FoxyDtos.FoxyChatRequest;
import com.wolfy.backend.api.dto.FoxyDtos.FoxyChatResponse;
import com.wolfy.backend.api.dto.FoxyDtos.FoxyConfirmActionRequest;
import com.wolfy.backend.api.dto.FoxyDtos.FoxyConfirmActionResponse;
import com.wolfy.backend.api.dto.FoxyDtos.FoxyStatusResponse;
import com.wolfy.backend.security.WolfyPrincipal;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Authenticated student endpoints for Wolfy's Foxy AI campus food assistant powered by Google Gemini.
 */
@RestController
@RequestMapping("/api/v1/foxy")
@PreAuthorize("hasRole('STUDENT')")
public class FoxyController {

    private final FoxyAssistantService foxyService;

    public FoxyController(FoxyAssistantService foxyService) {
        this.foxyService = foxyService;
    }

    @GetMapping("/status")
    public FoxyStatusResponse status(@AuthenticationPrincipal WolfyPrincipal principal) {
        return foxyService.getStatus(principal);
    }

    @PostMapping("/chat")
    public FoxyChatResponse chat(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @Valid @RequestBody FoxyChatRequest request) {
        return foxyService.chat(principal, request);
    }

    @PostMapping("/actions/confirm")
    public FoxyConfirmActionResponse confirmAction(
            @AuthenticationPrincipal WolfyPrincipal principal,
            @Valid @RequestBody FoxyConfirmActionRequest request,
            HttpServletRequest httpRequest) {
        return foxyService.confirmAction(principal, request, httpRequest.getRemoteAddr());
    }
}
