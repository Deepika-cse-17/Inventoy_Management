package com.warehouse.inventory.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity @Table(name="sales")
public class Sale {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
    @Column(nullable=false,length=150) private String customerName;
    @Column(name="product_id",nullable=false,length=100) private String productId;
    @Column(nullable=false) private int quantity;
    @Column(name="unit_price",nullable=false) private double unitPrice;
    @Column(name="total_amount",nullable=false) private double totalAmount;
    @Column(name="created_at",nullable=false) private LocalDateTime createdAt=LocalDateTime.now();
    protected Sale() {}
    public Sale(String customerName,String productId,int quantity,double unitPrice){this.customerName=customerName;this.productId=productId;this.quantity=quantity;this.unitPrice=unitPrice;this.totalAmount=quantity*unitPrice;}
    public Long getId(){return id;} public String getCustomerName(){return customerName;} public void setCustomerName(String customerName){this.customerName=customerName;} public String getProductId(){return productId;} public void setProductId(String productId){this.productId=productId;}
    public int getQuantity(){return quantity;} public void setQuantity(int quantity){this.quantity=quantity;} public double getUnitPrice(){return unitPrice;} public double getTotalAmount(){return totalAmount;} public LocalDateTime getCreatedAt(){return createdAt;}
}
