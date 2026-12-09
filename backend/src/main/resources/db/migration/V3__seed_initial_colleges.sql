-- V3: Initial campus catalog entries (registered status only; Swiggy serviceability remains UNSERVICED until approved)

INSERT INTO colleges (id, name, campus_code, city, state, delivery_point, official_email_domain, onboarding_status, serviceability_status)
SELECT '11111111-1111-4111-8111-111111111101', 'IIIT Tiruchirappalli', 'IIIT-TRICHY', 'Tiruchirappalli', 'Tamil Nadu', 'Main Academic Gate', 'iiitt.ac.in', 'APPROVED', 'UNSERVICED'
WHERE NOT EXISTS (SELECT 1 FROM colleges WHERE campus_code = 'IIIT-TRICHY');

INSERT INTO colleges (id, name, campus_code, city, state, delivery_point, official_email_domain, onboarding_status, serviceability_status)
SELECT '11111111-1111-4111-8111-111111111102', 'NIT Tiruchirappalli', 'NIT-TRICHY', 'Tiruchirappalli', 'Tamil Nadu', 'GJ Block Drop Point', 'nitt.edu', 'APPROVED', 'UNSERVICED'
WHERE NOT EXISTS (SELECT 1 FROM colleges WHERE campus_code = 'NIT-TRICHY');

INSERT INTO colleges (id, name, campus_code, city, state, delivery_point, official_email_domain, onboarding_status, serviceability_status)
SELECT '11111111-1111-4111-8111-111111111103', 'IIT Palakkad', 'IIT-PALAKKAD', 'Palakkad', 'Kerala', 'Nila Campus Main Gate', 'iitpkd.ac.in', 'PENDING_REVIEW', 'UNSERVICED'
WHERE NOT EXISTS (SELECT 1 FROM colleges WHERE campus_code = 'IIT-PALAKKAD');
