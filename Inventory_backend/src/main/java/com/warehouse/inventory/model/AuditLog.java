package com.warehouse.inventory.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity @Table(name="audit_logs",indexes=@Index(name="idx_audit_created",columnList="created_at"))
public class AuditLog {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
    @Column(nullable=false,length=100) private String username;
    @Column(nullable=false,length=100) private String action;
    @Column(nullable=false,length=100) private String entityType;
    @Column(length=100) private String entityId;
    @Column(length=4000) private String details;
    @Column(name="created_at",nullable=false) private LocalDateTime createdAt=LocalDateTime.now();
    protected AuditLog() {}
    public AuditLog(String username,String action,String entityType,String entityId,String details){this.username=username;this.action=action;this.entityType=entityType;this.entityId=entityId;this.details=details;}
    public Long getId(){return id;} public String getUsername(){return username;} public String getAction(){return action;} public String getEntityType(){return entityType;} public String getEntityId(){return entityId;} public String getDetails(){return details;} public LocalDateTime getCreatedAt(){return createdAt;}
}
