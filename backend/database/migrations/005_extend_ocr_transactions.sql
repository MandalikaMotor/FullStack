USE mandalika_motor;

ALTER TABLE transactions
    ADD COLUMN source ENUM('pos', 'ocr')
        NOT NULL DEFAULT 'pos',

    ADD COLUMN original_invoice_number VARCHAR(100)
        DEFAULT NULL,

    ADD COLUMN original_invoice_date DATE
        DEFAULT NULL,

    ADD CONSTRAINT uq_ocr_original_invoice
        UNIQUE (original_invoice_number);


ALTER TABLE transaction_items
    DROP CONSTRAINT CONSTRAINT_5,

    MODIFY COLUMN item_type ENUM(
        'service',
        'manual_service',
        'spare_part',
        'ocr_spare_part'
    ) NOT NULL,

    ADD CONSTRAINT chk_transaction_item_type
        CHECK (
            (item_type = 'service'
                AND service_id IS NOT NULL
                AND spare_part_id IS NULL)
            OR
            (item_type = 'manual_service'
                AND service_id IS NULL
                AND spare_part_id IS NULL)
            OR
            (item_type = 'spare_part'
                AND spare_part_id IS NOT NULL
                AND service_id IS NULL)
            OR
            (item_type = 'ocr_spare_part'
                AND service_id IS NULL
                AND spare_part_id IS NULL
                AND unit_cost IS NULL)
        );