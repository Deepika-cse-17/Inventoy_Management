package com.warehouse.inventory.controller;

import com.warehouse.inventory.model.AppNotification;
import com.warehouse.inventory.repository.AppNotificationRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {
    private final AppNotificationRepository notificationRepository;

    public NotificationController(AppNotificationRepository notificationRepository) {
        this.notificationRepository = notificationRepository;
    }

    @GetMapping
    public List<AppNotification> notifications(Authentication authentication) {
        return notificationRepository.findAllByRecipient_UsernameOrderByCreatedAtDesc(authentication.getName());
    }

    @PostMapping("/{id}/read")
    public AppNotification markRead(@PathVariable Long id, Authentication authentication) {
        AppNotification notification = notificationRepository.findByIdAndRecipient_Username(id, authentication.getName())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Notification not found"));
        notification.setRead(true);
        return notificationRepository.save(notification);
    }
}
