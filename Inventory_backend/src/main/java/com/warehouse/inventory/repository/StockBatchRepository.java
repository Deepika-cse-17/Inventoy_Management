package com.warehouse.inventory.repository;
import com.warehouse.inventory.model.StockBatch;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;
public interface StockBatchRepository extends JpaRepository<StockBatch,Long> { List<StockBatch> findByProductIdOrderByExpiryDateAsc(String productId); Optional<StockBatch> findByProductIdAndBatchNumber(String productId,String batchNumber); }
