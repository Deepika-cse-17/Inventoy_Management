package com.warehouse.inventory.model;

import jakarta.persistence.*;
import jakarta.validation.constraints.PositiveOrZero;
import java.time.LocalDate;

@Entity
@Table(name="stock_batches", indexes=@Index(name="idx_batch_product", columnList="product_id,batch_number"))
public class StockBatch {
    @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
    @Column(name="product_id", nullable=false, length=100) private String productId;
    @Column(name="batch_number", nullable=false, length=100) private String batchNumber;
    @PositiveOrZero @Column(nullable=false) private int quantity;
    @Column(name="expiry_date") private LocalDate expiryDate;
    protected StockBatch() {}
    public StockBatch(String productId,String batchNumber,int quantity,LocalDate expiryDate){this.productId=productId;this.batchNumber=batchNumber;this.quantity=quantity;this.expiryDate=expiryDate;}
    public Long getId(){return id;} public String getProductId(){return productId;} public void setProductId(String productId){this.productId=productId;}
    public String getBatchNumber(){return batchNumber;} public void setBatchNumber(String batchNumber){this.batchNumber=batchNumber;}
    public int getQuantity(){return quantity;} public void setQuantity(int quantity){this.quantity=quantity;}
    public LocalDate getExpiryDate(){return expiryDate;} public void setExpiryDate(LocalDate expiryDate){this.expiryDate=expiryDate;}
}
