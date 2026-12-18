package com.wolfy.backend.service;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Renders Wolfy's plain-text emails as a branded HTML alternative (plain text is still sent too). */
public final class WolfyEmailHtml {

    private static final Pattern URL = Pattern.compile("(https?://[^\\s<]+)");

    private WolfyEmailHtml() {
    }

    public static String escape(String s) {
        return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("\"", "&quot;");
    }

    private static String linkify(String escaped) {
        Matcher m = URL.matcher(escaped);
        return m.replaceAll(r -> "<a href=\"" + r.group(1) + "\" style=\"color:#FE7A42;\">" + r.group(1) + "</a>");
    }

    public static String render(String subject, String plainText) {
        StringBuilder body = new StringBuilder();
        boolean inList = false;
        for (String raw : plainText.replace("\r", "").split("\n")) {
            String line = raw.trim();
            if (line.startsWith("WOLFY —") || line.matches("=+")) {
                continue;
            }
            if (line.startsWith("• ")) {
                if (!inList) {
                    body.append("<ul style=\"padding-left:20px;margin:8px 0;\">");
                    inList = true;
                }
                body.append("<li style=\"margin:4px 0;\">").append(linkify(escape(line.substring(2)))).append("</li>");
                continue;
            }
            if (inList) {
                body.append("</ul>");
                inList = false;
            }
            if (!line.isEmpty()) {
                body.append("<p style=\"margin:10px 0;line-height:1.5;\">").append(linkify(escape(line))).append("</p>");
            }
        }
        if (inList) {
            body.append("</ul>");
        }
        return "<!DOCTYPE html><html><body style=\"margin:0;padding:0;background:#EFEFEB;font-family:Arial,Helvetica,sans-serif;color:#222;\">"
                + "<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\"><tr><td align=\"center\" style=\"padding:24px 12px;\">"
                + "<table role=\"presentation\" width=\"560\" cellpadding=\"0\" cellspacing=\"0\" style=\"max-width:560px;width:100%;background:#ffffff;border-radius:8px;overflow:hidden;\">"
                + "<tr><td style=\"background:#223D4F;color:#ffffff;padding:18px 24px;font-size:22px;font-weight:bold;\">WOLFY"
                + "<div style=\"font-size:12px;font-weight:normal;color:#EFEFEB;\">Scheduled campus food delivery</div></td></tr>"
                + "<tr><td style=\"padding:20px 24px;font-size:15px;\"><h2 style=\"margin:0 0 8px;color:#223D4F;font-size:18px;\">"
                + escape(subject) + "</h2>" + body
                + "</td></tr><tr><td style=\"padding:12px 24px;background:#EFEFEB;font-size:12px;color:#555;\">"
                + "You received this because of activity on your Wolfy account.</td></tr></table></td></tr></table></body></html>";
    }
}
