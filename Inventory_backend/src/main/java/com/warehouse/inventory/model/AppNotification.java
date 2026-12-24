package com.warehouse.inventory.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;
import com.fasterxml.jackson.annotation.JsonIgnore;

@Entity @Table(name="app_notifications")
public class AppNotification {
    public enum Type { LOW_STOCK, EXPIRING, SYSTEM }
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
    @Enumerated(EnumType.STRING) @Column(nullable=false,length=20) private Type type;
    @Column(nullable=false,length=500) private String message;
    @Column(name="is_read",nullable=false) private boolean read;
    @Column(name="created_at",nullable=false) private LocalDateTime createdAt=LocalDateTime.now();
    @ManyToOne(fetch=FetchType.LAZY)
    @JoinColumn(name="recipient_id")
    private User recipient;
    protected AppNotification() {}
    public AppNotification(Type type,String message){this.type=type;this.message=message;}
    public AppNotification(Type type,String message,User recipient){this(type,message);this.recipient=recipient;}
    public Long getId(){return id;} public Type getType(){return type;} public String getMessage(){return message;} public boolean isRead(){return read;} public void setRead(boolean read){this.read=read;} public LocalDateTime getCreatedAt(){return createdAt;}
    @JsonIgnore public User getRecipient(){return recipient;}
}
