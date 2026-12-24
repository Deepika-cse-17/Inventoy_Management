package com.warehouse.inventory.repository;

import com.warehouse.inventory.model.InventoryItem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.data.jpa.repository.Lock;

import java.util.List;
import java.util.Optional;
import jakarta.persistence.LockModeType;

public interface InventoryItemRepository extends JpaRepository<InventoryItem, String> {
    List<InventoryItem> findAllByOrderByQuantityAsc();

    List<InventoryItem> findAllByOrderByExpirationDateAsc();

    List<InventoryItem> findAllByOwner_Username(String username);

    List<InventoryItem> findAllByOwner_UsernameOrderByQuantityAsc(String username);

    List<InventoryItem> findAllByOwner_UsernameOrderByExpirationDateAsc(String username);

    List<InventoryItem> findByCategory(String category);

    List<InventoryItem> findByCategoryAndOwner_Username(String category, String username);

    Optional<InventoryItem> findByProductId(String productId);

    Optional<InventoryItem> findByProductIdAndOwner_Username(String productId, String username);

    Optional<InventoryItem> findBySku(String sku);

    Optional<InventoryItem> findBySkuAndOwner_Username(String sku, String username);

    Optional<InventoryItem> findByBarcode(String barcode);

    Optional<InventoryItem> findByBarcodeAndOwner_Username(String barcode, String username);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT item FROM InventoryItem item WHERE item.productId = :productId")
    Optional<InventoryItem> findByProductIdForUpdate(@Param("productId") String productId);

    List<InventoryItem> findByQuantityLessThanEqualOrderByQuantityAsc(int quantity);

    List<InventoryItem> findByQuantityLessThanEqualAndOwner_UsernameOrderByQuantityAsc(int quantity, String username);

    long countByCategory(String category);

    @Query("SELECT item FROM InventoryItem item WHERE "
            + "(:search IS NULL OR LOWER(item.productId) LIKE LOWER(CONCAT('%', :search, '%')) "
            + "OR LOWER(item.productName) LIKE LOWER(CONCAT('%', :search, '%')) "
            + "OR LOWER(item.sku) LIKE LOWER(CONCAT('%', :search, '%')) "
            + "OR LOWER(item.barcode) LIKE LOWER(CONCAT('%', :search, '%'))) "
            + "AND (:category IS NULL OR item.category = :category) "
            + "AND (:lowStockOnly = false OR item.quantity <= item.reorderLevel) "
            + "AND (:ownerUsername IS NULL OR item.owner.username = :ownerUsername)")
    Page<InventoryItem> searchItems(
            @Param("search") String search,
            @Param("category") String category,
            @Param("lowStockOnly") boolean lowStockOnly,
            @Param("ownerUsername") String ownerUsername,
            Pageable pageable);

}