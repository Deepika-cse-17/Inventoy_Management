package com.warehouse.inventory.repository;
import com.warehouse.inventory.model.InventoryLocation;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
public interface InventoryLocationRepository extends JpaRepository<InventoryLocation, Long> { Optional<InventoryLocation> findByCode(String code); }
