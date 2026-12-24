package com.warehouse.inventory.model;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

@Entity
@Table(name = "inventory_locations")
public class InventoryLocation {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @NotBlank @Size(max = 100)
    @Column(nullable=false, unique=true)
    private String code;
    @Size(max=150) private String warehouse;
    @Size(max=150) private String rack;
    @Size(max=150) private String bin;

    protected InventoryLocation() {}
    public InventoryLocation(String code, String warehouse, String rack, String bin) { this.code=code; this.warehouse=warehouse; this.rack=rack; this.bin=bin; }
    public Long getId(){return id;} public String getCode(){return code;} public void setCode(String code){this.code=code;}
    public String getWarehouse(){return warehouse;} public void setWarehouse(String warehouse){this.warehouse=warehouse;}
    public String getRack(){return rack;} public void setRack(String rack){this.rack=rack;}
    public String getBin(){return bin;} public void setBin(String bin){this.bin=bin;}
}
