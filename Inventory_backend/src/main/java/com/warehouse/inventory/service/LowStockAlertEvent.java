package com.warehouse.inventory.service;

public record LowStockAlertEvent(
        String recipientEmail,
        String recipientName,
        String productId,
        String productName,
        int quantity,
        int reorderLevel) {
}
