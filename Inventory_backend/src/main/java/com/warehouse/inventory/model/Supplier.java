package com.warehouse.inventory.model;

import jakarta.persistence.*;
import jakarta.validation.constraints.*;

@Entity
@Table(name = "suppliers")
public class Supplier {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @NotBlank @Size(max = 150)
    @Column(nullable = false, unique = true)
    private String name;
    @Size(max = 254) private String email;
    @Size(max = 30) private String phone;
    @Size(max = 500) private String address;

    protected Supplier() {}
    public Supplier(String name, String email, String phone, String address) { this.name=name; this.email=email; this.phone=phone; this.address=address; }
    public Long getId(){return id;} public String getName(){return name;} public void setName(String name){this.name=name;}
    public String getEmail(){return email;} public void setEmail(String email){this.email=email;}
    public String getPhone(){return phone;} public void setPhone(String phone){this.phone=phone;}
    public String getAddress(){return address;} public void setAddress(String address){this.address=address;}
}
