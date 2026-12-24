package com.warehouse.inventory.repository;
import com.warehouse.inventory.model.Sale;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface SaleRepository extends JpaRepository<Sale,Long> { List<Sale> findAllByOrderByCreatedAtDesc(); }
