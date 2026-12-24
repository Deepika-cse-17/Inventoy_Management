package com.warehouse.inventory.service;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.*;

class LowStockAlertEmailListenerTest {
    @Test
    void sendsPlainTextEmailToTheOwningUsersAddress() {
        ObjectProvider<JavaMailSender> senderProvider = mock(ObjectProvider.class);
        JavaMailSender sender = mock(JavaMailSender.class);
        when(senderProvider.getIfAvailable()).thenReturn(sender);
        LowStockAlertEmailListener listener = new LowStockAlertEmailListener(senderProvider, "alerts@example.com");

        listener.sendLowStockEmail(new LowStockAlertEvent(
                "owner@example.com", "owner", "SKU-1", "Green Tea", 4, 5));

        org.mockito.ArgumentCaptor<SimpleMailMessage> messageCaptor =
                org.mockito.ArgumentCaptor.forClass(SimpleMailMessage.class);
        verify(sender).send(messageCaptor.capture());
        SimpleMailMessage message = messageCaptor.getValue();
        assertEquals("alerts@example.com", message.getFrom());
        assertEquals("owner@example.com", message.getTo()[0]);
        assertEquals("Low stock alert: Green Tea", message.getSubject());
        org.junit.jupiter.api.Assertions.assertTrue(message.getText().contains("Current quantity: 4"));
    }

    @Test
    void reportsMissingMailConfigurationWithoutThrowingAfterStockIsCommitted() {
        ObjectProvider<JavaMailSender> senderProvider = mock(ObjectProvider.class);
        when(senderProvider.getIfAvailable()).thenReturn(null);
        LowStockAlertEmailListener listener = new LowStockAlertEmailListener(senderProvider, "");

        listener.sendLowStockEmail(new LowStockAlertEvent(
                "owner@example.com", "owner", "SKU-1", "Green Tea", 4, 5));

        verify(senderProvider).getIfAvailable();
    }
}
