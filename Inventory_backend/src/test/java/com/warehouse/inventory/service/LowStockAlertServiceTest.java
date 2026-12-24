package com.warehouse.inventory.service;

import com.warehouse.inventory.model.AppNotification;
import com.warehouse.inventory.model.InventoryItem;
import com.warehouse.inventory.model.User;
import com.warehouse.inventory.repository.AppNotificationRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.context.ApplicationEventPublisher;

import java.time.LocalDate;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class LowStockAlertServiceTest {
    private AppNotificationRepository notificationRepository;
    private ApplicationEventPublisher eventPublisher;
    private LowStockAlertService service;

    @BeforeEach
    void setUp() {
        notificationRepository = mock(AppNotificationRepository.class);
        eventPublisher = mock(ApplicationEventPublisher.class);
        service = new LowStockAlertService(notificationRepository, eventPublisher);
    }

    @Test
    void createsInAppAndEmailAlertForNewLowStockItem() {
        InventoryItem item = item(4, 5);
        User owner = new User("owner", "owner@example.com", "encoded", User.Role.USER);
        item.setOwner(owner);
        when(notificationRepository.save(any(AppNotification.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        service.notifyIfLowStock(item, false, true);

        verify(notificationRepository).save(argThat(notification ->
                notification.getType() == AppNotification.Type.LOW_STOCK
                        && notification.getRecipient() == owner
                        && notification.getMessage().contains("4 remaining")));
        ArgumentCaptor<Object> eventCaptor = ArgumentCaptor.forClass(Object.class);
        verify(eventPublisher).publishEvent(eventCaptor.capture());
        LowStockAlertEvent event = assertInstanceOf(LowStockAlertEvent.class, eventCaptor.getValue());
        assertEquals("owner@example.com", event.recipientEmail());
        assertEquals("SKU-1", event.productId());
    }

    @Test
    void doesNotRepeatAlertWhileItemRemainsBelowReorderLevel() {
        InventoryItem item = item(3, 5);
        item.setOwner(new User("owner", "owner@example.com", "encoded", User.Role.USER));

        service.notifyIfLowStock(item, true, false);

        verifyNoInteractions(notificationRepository, eventPublisher);
    }

    @Test
    void doesNotCreateAlertForItemsWithoutAnOwner() {
        service.notifyIfLowStock(item(2, 5), false, true);

        verifyNoInteractions(notificationRepository, eventPublisher);
    }

    @Test
    void createsAnotherAlertAfterStockHasRecoveredAndBecomesLowAgain() {
        InventoryItem item = item(4, 5);
        item.setOwner(new User("owner", "owner@example.com", "encoded", User.Role.USER));
        when(notificationRepository.save(any(AppNotification.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        service.notifyIfLowStock(item, false, false);

        verify(notificationRepository).save(any(AppNotification.class));
        verify(eventPublisher).publishEvent(any(Object.class));
    }

    private InventoryItem item(int quantity, int reorderLevel) {
        InventoryItem item = new InventoryItem(
                "SKU-1", "Green Tea", quantity, LocalDate.now().plusDays(30), "Beverages", 2.5);
        item.setReorderLevel(reorderLevel);
        return item;
    }
}
