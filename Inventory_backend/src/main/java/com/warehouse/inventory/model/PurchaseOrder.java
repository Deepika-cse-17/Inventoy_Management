package com.warehouse.inventory.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity @Table(name="purchase_orders")
public class PurchaseOrder {
    public enum Status { DRAFT, ORDERED, PARTIAL, RECEIVED, CANCELLED }
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
    @Column(name="supplier_id",nullable=false) private Long supplierId;
    @Column(name="product_id",nullable=false,length=100) private String productId;
    @Column(nullable=false) private int quantity;
    @Column(name="received_quantity",nullable=false) private int receivedQuantity;
    @Enumerated(EnumType.STRING) @Column(nullable=false,length=20) private Status status=Status.DRAFT;
    @Column(name="created_at",nullable=false) private LocalDateTime createdAt=LocalDateTime.now();
    protected PurchaseOrder() {}
    public PurchaseOrder(Long supplierId,String productId,int quantity){this.supplierId=supplierId;this.productId=productId;this.quantity=quantity;}
    public Long getId(){return id;} public Long getSupplierId(){return supplierId;} public void setSupplierId(Long supplierId){this.supplierId=supplierId;} public String getProductId(){return productId;} public void setProductId(String productId){this.productId=productId;}
    public int getQuantity(){return quantity;} public void setQuantity(int quantity){this.quantity=quantity;} public int getReceivedQuantity(){return receivedQuantity;} public void setReceivedQuantity(int value){this.receivedQuantity=value;}    public Status getStatus(){return status;} public void setStatus(Status status){this.status=status;} public LocalDateTime getCreatedAt(){return createdAt;}
}
