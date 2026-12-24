package com.warehouse.inventory.service;

import com.warehouse.inventory.model.AppNotification;
import com.warehouse.inventory.model.InventoryItem;
import com.warehouse.inventory.model.User;
import com.warehouse.inventory.repository.AppNotificationRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;

@Service
public class LowStockAlertService {
    private static final Logger logger = LoggerFactory.getLogger(LowStockAlertService.class);

    private final AppNotificationRepository notificationRepository;
    private final ApplicationEventPublisher eventPublisher;

    public LowStockAlertService(
            AppNotificationRepository notificationRepository,
            ApplicationEventPublisher eventPublisher) {
        this.notificationRepository = notificationRepository;
        this.eventPublisher = eventPublisher;
    }

    public void notifyIfLowStock(InventoryItem item, boolean wasLow, boolean newlyAdded) {
        boolean isLow = item.getQuantity() <= item.getReorderLevel();
        if (!isLow || (!newlyAdded && wasLow) || item.getOwner() == null) {
            return;
        }

        User recipient = item.getOwner();
        String productName = item.getProductName() == null || item.getProductName().isBlank()
                ? item.getProductId()
                : item.getProductName();
        String message = "Low stock: " + productName + " (" + item.getQuantity()
                + " remaining; reorder level " + item.getReorderLevel() + ").";
        notificationRepository.save(new AppNotification(AppNotification.Type.LOW_STOCK, message, recipient));

        if (recipient.getEmail() == null || recipient.getEmail().isBlank()) {
            logger.warn("Low-stock alert for {} saved in-app, but owner {} has no email address",
                    item.getProductId(), recipient.getUsername());
            return;
        }

        eventPublisher.publishEvent(new LowStockAlertEvent(
                recipient.getEmail(),
                recipient.getUsername(),
                item.getProductId(),
                productName,
                item.getQuantity(),
                item.getReorderLevel()));
    }
}
