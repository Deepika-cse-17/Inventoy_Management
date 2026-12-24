package com.warehouse.inventory.controller;

import com.warehouse.inventory.model.*;
import com.warehouse.inventory.repository.*;
import com.warehouse.inventory.service.InventoryService;
import jakarta.validation.Valid;
import org.springframework.http.*;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/operations")
public class OperationsController {
    private final SupplierRepository suppliers;
    private final PurchaseOrderRepository purchaseOrders;
    private final InventoryLocationRepository locations;
    private final StockBatchRepository batches;
    private final SaleRepository sales;
    private final AuditLogRepository auditLogs;
    private final AppNotificationRepository notifications;
    private final InventoryService inventory;

    public OperationsController(SupplierRepository suppliers, PurchaseOrderRepository purchaseOrders,
            InventoryLocationRepository locations, StockBatchRepository batches, SaleRepository sales,
            AuditLogRepository auditLogs, AppNotificationRepository notifications, InventoryService inventory) {
        this.suppliers=suppliers; this.purchaseOrders=purchaseOrders; this.locations=locations;
        this.batches=batches; this.sales=sales; this.auditLogs=auditLogs; this.notifications=notifications; this.inventory=inventory;
    }

    @GetMapping("/suppliers") public List<Supplier> suppliers(){ return suppliers.findAll(); }
    @PostMapping("/suppliers") public Supplier addSupplier(@Valid @RequestBody Supplier supplier, Authentication auth){ Supplier saved=suppliers.save(supplier); audit(auth,"CREATE","SUPPLIER",saved.getId().toString(),saved.getName()); return saved; }

    @GetMapping("/locations") public List<InventoryLocation> locations(){ return locations.findAll(); }
    @PostMapping("/locations") public InventoryLocation addLocation(@Valid @RequestBody InventoryLocation location, Authentication auth){ InventoryLocation saved=locations.save(location); audit(auth,"CREATE","LOCATION",saved.getId().toString(),saved.getCode()); return saved; }

    @GetMapping("/purchase-orders") public List<PurchaseOrder> orders(){ return purchaseOrders.findAllByOrderByCreatedAtDesc(); }
    @PostMapping("/purchase-orders") public PurchaseOrder createOrder(@RequestBody PurchaseOrder order, Authentication auth){
        if(order.getQuantity()<1) throw new IllegalArgumentException("Quantity must be at least 1");
        order.setStatus(PurchaseOrder.Status.ORDERED); PurchaseOrder saved=purchaseOrders.save(order);
        audit(auth,"CREATE","PURCHASE_ORDER",saved.getId().toString(),"Product "+saved.getProductId()+" quantity "+saved.getQuantity()); return saved;
    }
    public record ReceiveRequest(int quantity, String batchNumber, LocalDate expiryDate) {}
    @PostMapping("/purchase-orders/{id}/receive") public PurchaseOrder receive(@PathVariable Long id,@RequestBody ReceiveRequest request,Authentication auth){
        PurchaseOrder order=purchaseOrders.findById(id).orElseThrow(() -> new IllegalArgumentException("Purchase order not found"));
        if(request.quantity()<1) throw new IllegalArgumentException("Quantity must be at least 1");
        int remaining=order.getQuantity()-order.getReceivedQuantity(); if(request.quantity()>remaining) throw new IllegalArgumentException("Receive quantity exceeds remaining quantity");
        inventory.stockIn(order.getProductId(),request.quantity(),auth==null?"system":auth.getName());
        if(request.batchNumber()!=null&&!request.batchNumber().isBlank()) batches.save(new StockBatch(order.getProductId(),request.batchNumber(),request.quantity(),request.expiryDate()));
        order.setReceivedQuantity(order.getReceivedQuantity()+request.quantity()); order.setStatus(order.getReceivedQuantity()==order.getQuantity()?PurchaseOrder.Status.RECEIVED:PurchaseOrder.Status.PARTIAL); PurchaseOrder saved=purchaseOrders.save(order);
        audit(auth,"RECEIVE","PURCHASE_ORDER",saved.getId().toString(),"Received "+request.quantity()); return saved;
    }

    @GetMapping("/batches/{productId}") public List<StockBatch> productBatches(@PathVariable String productId){ return batches.findByProductIdOrderByExpiryDateAsc(productId); }
    @PostMapping("/batches") public StockBatch addBatch(@RequestBody StockBatch batch,Authentication auth){
        if(batch.getQuantity()<0) throw new IllegalArgumentException("Quantity cannot be negative"); StockBatch saved=batches.save(batch); audit(auth,"CREATE","BATCH",saved.getId().toString(),saved.getBatchNumber()); return saved;
    }

    @GetMapping("/sales") public List<Sale> sales(){ return sales.findAllByOrderByCreatedAtDesc(); }
    @PostMapping("/sales") public Sale sale(@RequestBody Sale request,Authentication auth){
        if(request.getQuantity()<1) throw new IllegalArgumentException("Quantity must be at least 1");
        inventory.stockOut(request.getProductId(),request.getQuantity(),auth==null?"system":auth.getName());
        InventoryItem item=inventory.getItemById(request.getProductId()).orElseThrow(() -> new IllegalArgumentException("Item not found"));
        Sale saved=sales.save(new Sale(request.getCustomerName(),request.getProductId(),request.getQuantity(),item.getUnitPrice())); audit(auth,"CREATE","SALE",saved.getId().toString(),saved.getTotalAmount()+" total"); return saved;
    }

    @GetMapping("/notifications") public List<AppNotification> notifications(){ return notifications.findAllByOrderByCreatedAtDesc(); }
    @PostMapping("/notifications/{id}/read") public AppNotification read(@PathVariable Long id){ AppNotification notification=notifications.findById(id).orElseThrow(); notification.setRead(true); return notifications.save(notification); }
    @PostMapping("/notifications/generate") public Map<String,Object> generateNotifications(){
        List<InventoryItem> low=inventory.getLowStockItems(null); int created=0;
        for(InventoryItem item:low){ notifications.save(new AppNotification(AppNotification.Type.LOW_STOCK,"Low stock: "+item.getProductId()+" ("+item.getQuantity()+" remaining)")); created++; }
        List<InventoryItem> expiring=inventory.getAllItems().stream().filter(i->i.getExpirationDate()!=null&&i.getExpirationDate().isBefore(java.time.LocalDate.now().plusDays(30))).toList();
        for(InventoryItem item:expiring){ notifications.save(new AppNotification(AppNotification.Type.EXPIRING,"Expiring soon: "+item.getProductId()+" on "+item.getExpirationDate())); created++; }
        return Map.of("success",true,"created",created);
    }

    @GetMapping("/audit") public List<AuditLog> audit(){ return auditLogs.findAllByOrderByCreatedAtDesc(); }
    @GetMapping(value="/export/inventory.csv",produces="text/csv") public ResponseEntity<byte[]> exportInventory(){
        StringBuilder csv=new StringBuilder("productId,sku,barcode,name,category,quantity,reorderLevel,unitPrice,expirationDate\n");
        for(InventoryItem i:inventory.getAllItems()) csv.append(csv(i)).append('\n');
        return csvResponse("inventory.csv",csv.toString());
    }
    @GetMapping(value="/export/movements.csv",produces="text/csv") public ResponseEntity<byte[]> exportMovements(){
        StringBuilder csv=new StringBuilder("id,productId,type,quantity,date,user\n");
        for(StockMovement m:inventory.getAllMovements()) csv.append(csv(m)).append('\n');
        return csvResponse("movements.csv",csv.toString());
    }

    private String csv(InventoryItem i){ return String.join(",",escape(i.getProductId()),escape(i.getSku()),escape(i.getBarcode()),escape(i.getProductName()),escape(i.getCategory()),""+i.getQuantity(),""+i.getReorderLevel(),""+i.getUnitPrice(),""+i.getExpirationDate()); }
    private String csv(StockMovement m){ return String.join(",",String.valueOf(m.getId()),escape(m.getProductId()),escape(m.getType().name()),String.valueOf(m.getQuantity()),escape(m.getMovementDate().toString()),escape(m.getPerformedBy())); }
    private String escape(String value){ if(value==null)return ""; return value.replace(",", " ").replace("\n", " "); }
    private ResponseEntity<byte[]> csvResponse(String filename,String content){ return ResponseEntity.ok().header(HttpHeaders.CONTENT_DISPOSITION,"attachment; filename=\""+filename+"\"").contentType(new MediaType("text","csv",StandardCharsets.UTF_8)).body(content.getBytes(StandardCharsets.UTF_8)); }
    private void audit(Authentication auth,String action,String type,String id,String details){ auditLogs.save(new AuditLog(auth==null?"system":auth.getName(),action,type,id,details)); }
}
