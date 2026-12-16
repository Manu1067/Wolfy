package com.wolfy.backend.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.util.UUID;

@Entity
@Table(name = "flexible_off_slot_request_items")
public class FlexibleOffSlotRequestItem {

    @Id
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "request_id", nullable = false)
    private FlexibleOffSlotRequest request;

    @Column(name = "item_id", nullable = false, length = 80)
    private String itemId;

    @Column(name = "item_name", nullable = false, length = 160)
    private String itemName;

    @Column(nullable = false, length = 80)
    private String category;

    @Column(name = "is_veg", nullable = false)
    private boolean veg = true;

    @Column(nullable = false)
    private int quantity;

    @Column(name = "unit_price_inr", nullable = false, precision = 10, scale = 2)
    private BigDecimal unitPriceInr;

    @Column(name = "line_total_inr", nullable = false, precision = 10, scale = 2)
    private BigDecimal lineTotalInr;

    @PrePersist
    void onCreate() {
        if (id == null) id = UUID.randomUUID();
    }

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public FlexibleOffSlotRequest getRequest() { return request; }
    public void setRequest(FlexibleOffSlotRequest request) { this.request = request; }
    public String getItemId() { return itemId; }
    public void setItemId(String itemId) { this.itemId = itemId; }
    public String getItemName() { return itemName; }
    public void setItemName(String itemName) { this.itemName = itemName; }
    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }
    public boolean isVeg() { return veg; }
    public void setVeg(boolean veg) { this.veg = veg; }
    public int getQuantity() { return quantity; }
    public void setQuantity(int quantity) { this.quantity = quantity; }
    public BigDecimal getUnitPriceInr() { return unitPriceInr; }
    public void setUnitPriceInr(BigDecimal unitPriceInr) { this.unitPriceInr = unitPriceInr; }
    public BigDecimal getLineTotalInr() { return lineTotalInr; }
    public void setLineTotalInr(BigDecimal lineTotalInr) { this.lineTotalInr = lineTotalInr; }
}
