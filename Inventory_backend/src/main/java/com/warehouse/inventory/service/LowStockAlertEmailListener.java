package com.warehouse.inventory.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.transaction.event.TransactionPhase;

@Component
public class LowStockAlertEmailListener {
    private static final Logger logger = LoggerFactory.getLogger(LowStockAlertEmailListener.class);

    private final ObjectProvider<JavaMailSender> mailSenderProvider;
    private final String fromAddress;

    public LowStockAlertEmailListener(
            ObjectProvider<JavaMailSender> mailSenderProvider,
            @Value("${app.mail.from:}") String fromAddress) {
        this.mailSenderProvider = mailSenderProvider;
        this.fromAddress = fromAddress;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void sendLowStockEmail(LowStockAlertEvent event) {
        JavaMailSender mailSender = mailSenderProvider.getIfAvailable();
        if (mailSender == null || fromAddress.isBlank()) {
            logger.error("Low-stock email for {} was not sent; configure MAIL_HOST and MAIL_FROM",
                    event.productId());
            return;
        }

        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(fromAddress);
        message.setTo(event.recipientEmail());
        message.setSubject("Low stock alert: " + event.productName());
        message.setText("Hello " + event.recipientName() + ",\n\n"
                + event.productName() + " (product ID " + event.productId() + ") is low in stock.\n"
                + "Current quantity: " + event.quantity() + "\n"
                + "Reorder level: " + event.reorderLevel() + "\n\n"
                + "Please review your inventory.");
        try {
            mailSender.send(message);
        } catch (MailException exception) {
            logger.error("Unable to send low-stock email for product {}", event.productId(), exception);
        }
    }
}
