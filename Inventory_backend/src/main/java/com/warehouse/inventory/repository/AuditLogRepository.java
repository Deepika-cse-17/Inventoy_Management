package com.warehouse.inventory.repository;
import com.warehouse.inventory.model.AuditLog;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface AuditLogRepository extends JpaRepository<AuditLog,Long> { List<AuditLog> findAllByOrderByCreatedAtDesc(); }
