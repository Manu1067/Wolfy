package com.wolfy.backend.swiggy;

import org.springframework.http.HttpStatus;

public class SwiggyMcpException extends RuntimeException {

    private final HttpStatus httpStatus;
    private final String errorCode;
    private final Integer jsonRpcCode;
    private final Long retryAfterSeconds;
    private final String reportId;

    public SwiggyMcpException(
            HttpStatus httpStatus,
            String errorCode,
            String message,
            Integer jsonRpcCode,
            Long retryAfterSeconds,
            String reportId) {
        super(message);
        this.httpStatus = httpStatus;
        this.errorCode = errorCode;
        this.jsonRpcCode = jsonRpcCode;
        this.retryAfterSeconds = retryAfterSeconds;
        this.reportId = reportId;
    }

    public static SwiggyMcpException authExpired(String message) {
        return new SwiggyMcpException(HttpStatus.UNAUTHORIZED, "SWIGGY_AUTH_EXPIRED", message, -32001, null, null);
    }

    public static SwiggyMcpException rateLimited(String message, Long retryAfterSeconds) {
        return new SwiggyMcpException(HttpStatus.TOO_MANY_REQUESTS, "SWIGGY_RATE_LIMITED", message, -32000, retryAfterSeconds, null);
    }

    public static SwiggyMcpException upstream(HttpStatus status, String code, String message) {
        return new SwiggyMcpException(status, code, message, null, null, null);
    }

    public HttpStatus getHttpStatus() {
        return httpStatus;
    }

    public String getErrorCode() {
        return errorCode;
    }

    public Integer getJsonRpcCode() {
        return jsonRpcCode;
    }

    public Long getRetryAfterSeconds() {
        return retryAfterSeconds;
    }

    public String getReportId() {
        return reportId;
    }
}
