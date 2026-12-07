# WOLFY Database Design

## Initial schema

### colleges
Stores campus identity and a unique human-readable campus code.

- `id` UUID, primary key
- `name` VARCHAR(160)
- `campus_code` VARCHAR(32), unique
- `created_at` timestamptz

### users
Stores application users associated with one college.

- `id` UUID, primary key
- `college_id` UUID, foreign key to colleges
- `email` VARCHAR(254), unique
- `display_name` VARCHAR(120)
- `role` VARCHAR(32)
- `created_at` timestamptz

## Planned entities

Restaurants, menu categories, menu items, availability windows, delivery locations, carts, orders, order items, scheduled deliveries, partners, and integration events will be added through versioned Flyway migrations.

## Guidelines

Use UUID primary keys, timestamptz columns, optimistic or transactional updates for order state, database constraints for status transitions where practical, and append-only audit or event tables for externally synchronized operations.
