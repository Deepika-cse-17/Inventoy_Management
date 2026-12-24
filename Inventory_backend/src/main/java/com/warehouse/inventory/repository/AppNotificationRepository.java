package com.warehouse.inventory.repository;
import com.warehouse.inventory.model.AppNotification;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface AppNotificationRepository extends JpaRepository<AppNotification,Long> {
    List<AppNotification> findAllByOrderByCreatedAtDesc();
    List<AppNotification> findAllByRecipient_UsernameOrderByCreatedAtDesc(String username);
    Optional<AppNotification> findByIdAndRecipient_Username(Long id, String username);
}
