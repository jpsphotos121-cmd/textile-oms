import Time "mo:core/Time";
import Text "mo:core/Text";
import Int "mo:core/Int";
import Nat "mo:core/Nat";
import Map "mo:core/Map";
import List "mo:core/List";
import Principal "mo:core/Principal";
import Runtime "mo:core/Runtime";
import Iter "mo:core/Iter";
import Set "mo:core/Set";
import Order "mo:core/Order";
import Array "mo:core/Array";
import Authorization "authorization/access-control";
import MixinAuthorization "authorization/MixinAuthorization";

actor {
  let accessControlState = Authorization.initState();
  include MixinAuthorization(accessControlState);

  var nextId = 1;

  func generateId() : Nat {
    let id = nextId;
    nextId += 1;
    id;
  };

  public type Party = {
    id : Nat;
    principal : Principal;
    name : Text;
    contact : Text;
    address : Text;
    gstNumber : Text;
  };

  module Party {
    public func compare(p1 : Party, p2 : Party) : Order.Order {
      Text.compare(p1.name, p2.name);
    };
  };

  public type Supplier = {
    id : Nat;
    principal : Principal;
    name : Text;
    contact : Text;
    address : Text;
    specialization : Text;
  };

  module Supplier {
    public func compare(s1 : Supplier, s2 : Supplier) : Order.Order {
      Text.compare(s1.name, s2.name);
    };
  };

  public type Item = {
    id : Nat;
    name : Text;
    fabricType : Text;
    supplierId : Nat;
    unit : Text;
    pricePerUnit : Float;
  };

  module Item {
    public func compare(i1 : Item, i2 : Item) : Order.Order {
      Text.compare(i1.name, i2.name);
    };
  };

  public type OrderLine = {
    itemId : Nat;
    quantity : Nat;
    unit : Text;
    supplierIdCached : Nat;
  };

  module OrderLine {
    public func compare(ol1 : OrderLine, ol2 : OrderLine) : Order.Order {
      Nat.compare(ol1.supplierIdCached, ol2.supplierIdCached);
    };
  };

  public type Order = {
    id : Nat;
    date : Time.Time;
    partyId : Nat;
    status : OrderStatus;
    orderLines : [OrderLine];
    supplierIds : [Nat];
  };

  module OrderModule {
    public func compare(o1 : Order, o2 : Order) : Order.Order {
      Nat.compare(o1.id, o2.id);
    };
  };

  public type SubOrder = {
    id : Nat;
    orderId : Nat;
    supplierId : Nat;
    status : OrderStatus;
    orderLines : [OrderLine];
  };

  module SubOrder {
    public func compare(so1 : SubOrder, so2 : SubOrder) : Order.Order {
      Nat.compare(so1.supplierId, so2.supplierId);
    };
  };

  public type OrderStatus = {
    #pending;
    #sentToSupplier;
    #partiallyDispatched;
    #fullyDispatched;
    #cancelled;
  };

  public type UserProfile = {
    name : Text;
    entityType : { #party : Nat; #supplier : Nat; #admin };
  };

  let parties = Map.empty<Nat, Party>();
  let suppliers = Map.empty<Nat, Supplier>();
  let items = Map.empty<Nat, Item>();
  let orders = Map.empty<Nat, Order>();
  let subOrders = Map.empty<Nat, SubOrder>();
  let supplierOrdersIndex = Map.empty<Nat, Set.Set<Nat>>();
  let partyOrdersIndex = Map.empty<Nat, Set.Set<Nat>>();
  let userProfiles = Map.empty<Principal, UserProfile>();
  // Design photo URLs per item: itemId -> [url]
  let itemDesignPhotos = Map.empty<Nat, [Text]>();

  // === Utility/Invariants Functions ===
  func getOrderInternal(orderId : Nat) : Order {
    switch (orders.get(orderId)) {
      case (null) { Runtime.trap("Order not found") };
      case (?order) { order };
    };
  };

  func getSubOrderInternal(subOrderId : Nat) : SubOrder {
    switch (subOrders.get(subOrderId)) {
      case (null) { Runtime.trap("SubOrder not found") };
      case (?subOrder) { subOrder };
    };
  };

  func getPartyInternal(partyId : Nat) : Party {
    switch (parties.get(partyId)) {
      case (null) { Runtime.trap("Party not found") };
      case (?party) { party };
    };
  };

  func getSupplierInternal(supplierId : Nat) : Supplier {
    switch (suppliers.get(supplierId)) {
      case (null) { Runtime.trap("Supplier not found") };
      case (?supplier) { supplier };
    };
  };

  func getItemInternal(itemId : Nat) : Item {
    switch (items.get(itemId)) {
      case (null) { Runtime.trap("Item not found") };
      case (?item) { item };
    };
  };

  // Input Types
  public type CreateOrderInput = {
    partyId : Nat;
    orderLines : [OrderLineInput];
  };

  public type OrderLineInput = {
    itemId : Nat;
    quantity : Nat;
  };

  // === User Profile Functions ===
  public query ({ caller }) func getCallerUserProfile() : async ?UserProfile {
    if (not (Authorization.hasPermission(accessControlState, caller, #user))) {
      Runtime.trap("Unauthorized: Only users can view profiles");
    };
    userProfiles.get(caller);
  };

  public query ({ caller }) func getUserProfile(user : Principal) : async ?UserProfile {
    if (caller != user and not Authorization.isAdmin(accessControlState, caller)) {
      Runtime.trap("Unauthorized: Can only view your own profile");
    };
    userProfiles.get(user);
  };

  public shared ({ caller }) func saveCallerUserProfile(profile : UserProfile) : async () {
    if (not (Authorization.hasPermission(accessControlState, caller, #user))) {
      Runtime.trap("Unauthorized: Only users can save profiles");
    };
    userProfiles.add(caller, profile);
  };

  public query ({ caller }) func getAllUsers() : async [{ principal : Principal; role : Text; profile : ?UserProfile }] {
    if (not (Authorization.isAdmin(accessControlState, caller))) {
      Runtime.trap("Unauthorized: Only admins can view all users");
    };
    accessControlState.userRoles.entries().map(func((p, role)) {
      let roleText = switch (role) {
        case (#admin) { "admin" };
        case (#user) { "user" };
        case (#guest) { "guest" };
      };
      {
        principal = p;
        role = roleText;
        profile = userProfiles.get(p);
      };
    }).toArray();
  };

  public shared ({ caller }) func revokeUserAccess(user : Principal) : async () {
    if (not (Authorization.isAdmin(accessControlState, caller))) {
      Runtime.trap("Unauthorized: Only admins can revoke user access");
    };
    accessControlState.userRoles.remove(user);
    userProfiles.remove(user);
  };

  public shared ({ caller }) func revokeUserProfile(user : Principal) : async () {
    if (not (Authorization.isAdmin(accessControlState, caller))) {
      Runtime.trap("Unauthorized: Only admins can revoke user access");
    };
    userProfiles.remove(user);
  };

  // === Party CRUD ===
  public shared ({ caller }) func createParty(party : Party) : async Nat {
    if (not (Authorization.hasPermission(accessControlState, caller, #admin))) {
      Runtime.trap("Unauthorized: Only admins can create parties");
    };

    let id = generateId();
    let partyWithId : Party = {
      party with
      id;
    };
    parties.add(id, partyWithId);
    id;
  };

  public query ({ caller }) func getParty(partyId : Nat) : async Party {
    let party = getPartyInternal(partyId);
    if (not Authorization.isAdmin(accessControlState, caller) and caller != party.principal) {
      Runtime.trap("Unauthorized: Can only view your own party details");
    };
    party;
  };

  public query ({ caller }) func getAllParties() : async [Party] {
    if (not (Authorization.hasPermission(accessControlState, caller, #admin))) {
      Runtime.trap("Unauthorized: Only admins can view all parties");
    };
    parties.values().toArray().sort();
  };

  public shared ({ caller }) func updateParty(partyId : Nat, party : Party) : async () {
    if (not (Authorization.hasPermission(accessControlState, caller, #admin))) {
      Runtime.trap("Unauthorized: Only admins can update parties");
    };
    if (not parties.containsKey(partyId)) { Runtime.trap("Party not found") };
    parties.add(partyId, { party with id = partyId });
  };

  public shared ({ caller }) func deleteParty(partyId : Nat) : async () {
    if (not (Authorization.hasPermission(accessControlState, caller, #admin))) {
      Runtime.trap("Unauthorized: Only admins can delete parties");
    };
    if (not parties.containsKey(partyId)) { Runtime.trap("Party not found") };
    parties.remove(partyId);
  };

  // === Supplier CRUD ===
  public shared ({ caller }) func createSupplier(supplier : Supplier) : async Nat {
    if (not (Authorization.hasPermission(accessControlState, caller, #admin))) {
      Runtime.trap("Unauthorized: Only admins can create suppliers");
    };

    let id = generateId();
    let supplierWithId : Supplier = {
      supplier with
      id;
    };
    suppliers.add(id, supplierWithId);
    id;
  };

  public query ({ caller }) func getSupplier(supplierId : Nat) : async Supplier {
    let supplier = getSupplierInternal(supplierId);
    if (not Authorization.isAdmin(accessControlState, caller) and caller != supplier.principal) {
      Runtime.trap("Unauthorized: Can only view your own supplier details");
    };
    supplier;
  };

  public query ({ caller }) func getAllSuppliers() : async [Supplier] {
    if (not (Authorization.hasPermission(accessControlState, caller, #admin))) {
      Runtime.trap("Unauthorized: Only admins can view all suppliers");
    };
    suppliers.values().toArray().sort();
  };

  public shared ({ caller }) func updateSupplier(supplierId : Nat, supplier : Supplier) : async () {
    if (not (Authorization.hasPermission(accessControlState, caller, #admin))) {
      Runtime.trap("Unauthorized: Only admins can update suppliers");
    };
    if (not suppliers.containsKey(supplierId)) { Runtime.trap("Supplier not found") };
    suppliers.add(supplierId, { supplier with id = supplierId });
  };

  public shared ({ caller }) func deleteSupplier(supplierId : Nat) : async () {
    if (not (Authorization.hasPermission(accessControlState, caller, #admin))) {
      Runtime.trap("Unauthorized: Only admins can delete suppliers");
    };
    if (not suppliers.containsKey(supplierId)) { Runtime.trap("Supplier not found") };
    suppliers.remove(supplierId);
  };

  // === Item CRUD ===
  public shared ({ caller }) func createItem(item : Item) : async Nat {
    if (not (Authorization.hasPermission(accessControlState, caller, #admin))) {
      Runtime.trap("Unauthorized: Only admins can create items");
    };
    let id = generateId();
    let _ = getSupplierInternal(item.supplierId);
    let itemWithId = {
      item with
      id;
    };
    items.add(id, itemWithId);
    id;
  };

  public query ({ caller }) func getItem(itemId : Nat) : async Item {
    if (not (Authorization.hasPermission(accessControlState, caller, #user))) {
      Runtime.trap("Unauthorized: Only authenticated users can view items");
    };
    getItemInternal(itemId);
  };

  public query ({ caller }) func getAllItems() : async [Item] {
    if (not (Authorization.hasPermission(accessControlState, caller, #user))) {
      Runtime.trap("Unauthorized: Only authenticated users can view items");
    };
    items.values().toArray().sort();
  };

  public shared ({ caller }) func updateItem(itemId : Nat, item : Item) : async () {
    if (not (Authorization.hasPermission(accessControlState, caller, #admin))) {
      Runtime.trap("Unauthorized: Only admins can update items");
    };
    if (not items.containsKey(itemId)) { Runtime.trap("Item not found") };
    let _ = getSupplierInternal(item.supplierId);
    items.add(itemId, { item with id = itemId });
  };

  public shared ({ caller }) func deleteItem(itemId : Nat) : async () {
    if (not (Authorization.hasPermission(accessControlState, caller, #admin))) {
      Runtime.trap("Unauthorized: Only admins can delete items");
    };
    if (not items.containsKey(itemId)) { Runtime.trap("Item not found") };
    items.remove(itemId);
    itemDesignPhotos.remove(itemId);
  };

  // === Item Design Photos ===
  public shared ({ caller }) func saveItemDesignPhotos(itemId : Nat, urls : [Text]) : async () {
    if (not (Authorization.hasPermission(accessControlState, caller, #admin))) {
      Runtime.trap("Unauthorized: Only admins can manage item design photos");
    };
    if (not items.containsKey(itemId)) { Runtime.trap("Item not found") };
    itemDesignPhotos.add(itemId, urls);
  };

  public query ({ caller }) func getItemDesignPhotos(itemId : Nat) : async [Text] {
    if (not (Authorization.hasPermission(accessControlState, caller, #user))) {
      Runtime.trap("Unauthorized: Only authenticated users can view design photos");
    };
    switch (itemDesignPhotos.get(itemId)) {
      case (null) { [] };
      case (?urls) { urls };
    };
  };

  public query ({ caller }) func getAllItemDesignPhotos() : async [(Nat, [Text])] {
    if (not (Authorization.hasPermission(accessControlState, caller, #user))) {
      Runtime.trap("Unauthorized: Only authenticated users can view design photos");
    };
    itemDesignPhotos.entries().toArray();
  };

  // === B2B Order Upload + Processing ===
  type SupplierOrderEntry = {
    supplierId : Nat;
    orderLineIds : [Nat];
  };

  func getSupplierOrderLineMapId(orderId : Nat) : [SupplierOrderEntry] {
    let supplierOrderLineMap = Map.empty<Nat, List.List<Nat>>();
    let order = getOrderInternal(orderId);
    let orderLinesArray = order.orderLines;

    for (orderLine in orderLinesArray.values()) {
      let supplierId = orderLine.supplierIdCached;
      let itemId = orderLine.itemId;
      switch (supplierOrderLineMap.get(supplierId)) {
        case (null) {
          let orderLineList = List.empty<Nat>();
          orderLineList.add(itemId);
          supplierOrderLineMap.add(supplierId, orderLineList);
        };
        case (?orderLineList) {
          orderLineList.add(itemId);
        };
      };
    };
    supplierOrderLineMap.entries().map(func((supplierId, orderLineList)) { { supplierId; orderLineIds = orderLineList.toArray() } }).toArray();
  };

  public query ({ caller }) func getSupplierOrderLineMap(orderId : Nat) : async [SupplierOrderEntry] {
    if (not (Authorization.hasPermission(accessControlState, caller, #admin))) {
      Runtime.trap("Unauthorized: Only admins can view supplier order line maps");
    };
    getSupplierOrderLineMapId(orderId);
  };

  public shared ({ caller }) func createOrder(input : CreateOrderInput) : async Nat {
    if (not (Authorization.hasPermission(accessControlState, caller, #admin))) {
      Runtime.trap("Unauthorized: Only admins can create orders");
    };

    let orderId = generateId();
    let subOrderList = List.empty<Nat>();

    for (item in input.orderLines.values()) {
      let _ = getItemInternal(item.itemId);
    };

    let party = getPartyInternal(input.partyId);

    let orderLines = input.orderLines.map(
      func(line) {
        let item = getItemInternal(line.itemId);
        {
          itemId = line.itemId;
          quantity = line.quantity;
          unit = item.unit;
          supplierIdCached = item.supplierId;
        };
      }
    );

    let uniqueSupplierIds = orderLines.map(func(line) { line.supplierIdCached });
    let supplierList = List.empty<Nat>();
    for (id in uniqueSupplierIds.values()) {
      supplierList.add(id);
    };
    let supplierIds = supplierList.toArray();
    let newOrder : Order = {
      id = orderId;
      date = Time.now();
      partyId = party.id;
      status = #pending;
      orderLines;
      supplierIds;
    };
    orders.add(orderId, newOrder);

    let supplierIdSet = Set.empty<Nat>();
    for (supplierId in supplierIds.values()) {
      supplierIdSet.add(supplierId);
    };
    partyOrdersIndex.add(party.id, supplierIdSet);

    let subOrderIdList = List.empty<Nat>();
    for (supplierId in supplierIds.values()) {
      let subOrderId = generateId();
      let lines = orderLines.filter(func(line) { line.supplierIdCached == supplierId });
      let newSubOrder : SubOrder = {
        id = subOrderId;
        orderId;
        supplierId;
        status = #pending;
        orderLines = lines;
      };
      subOrders.add(subOrderId, newSubOrder);

      let subOrderList = List.empty<Nat>();
      subOrderList.add(subOrderId);
      subOrderIdList.add(subOrderId);

      let orderIdSet = Set.singleton<Nat>(orderId);
      supplierOrdersIndex.add(supplierId, orderIdSet);
    };

    orderId;
  };

  // === Query Order + Line Items ===
  public query ({ caller }) func getOrder(orderId : Nat) : async Order {
    let order = getOrderInternal(orderId);
    let party = getPartyInternal(order.partyId);
    if (not Authorization.isAdmin(accessControlState, caller) and caller != party.principal) {
      Runtime.trap("Unauthorized: Can only view your own orders");
    };
    order;
  };

  public query ({ caller }) func getSupplierIdsByOrder(orderId : Nat) : async [Nat] {
    let order = getOrderInternal(orderId);
    let party = getPartyInternal(order.partyId);
    if (not Authorization.isAdmin(accessControlState, caller) and caller != party.principal) {
      Runtime.trap("Unauthorized: Can only view your own orders");
    };
    order.supplierIds;
  };

  // === SUPPLIER QUERIES ===
  public query ({ caller }) func getOrdersBySupplier(supplierId : Nat) : async [Order] {
    let supplier = getSupplierInternal(supplierId);
    if (not Authorization.isAdmin(accessControlState, caller) and caller != supplier.principal) {
      Runtime.trap("Unauthorized: Can only view your own supplier orders");
    };

    let supplierOrderIds = supplierOrdersIndex.get(supplierId);
    let resultList = List.empty<Order>();
    switch (supplierOrderIds) {
      case (null) { return [] };
      case (?orderIds) {
        for (orderId in orderIds.values()) {
          switch (orders.get(orderId)) {
            case (null) {};
            case (?order) { resultList.add(order) };
          };
        };
      };
    };
    resultList.toArray();
  };

  public query ({ caller }) func getSubOrdersBySupplier(supplierId : Nat) : async [SubOrder] {
    let supplier = getSupplierInternal(supplierId);
    if (not Authorization.isAdmin(accessControlState, caller) and caller != supplier.principal) {
      Runtime.trap("Unauthorized: Can only view your own suborders");
    };

    let resultList = List.empty<SubOrder>();
    for (subOrder in subOrders.values()) {
      if (subOrder.supplierId == supplierId) {
        resultList.add(subOrder);
      };
    };
    resultList.toArray();
  };

  public query ({ caller }) func getSubOrdersForPartitionedOrder(orderId : Nat, supplierId : Nat) : async [SubOrder] {
    let supplier = getSupplierInternal(supplierId);
    if (not Authorization.isAdmin(accessControlState, caller) and caller != supplier.principal) {
      Runtime.trap("Unauthorized: Can only view your own suborders");
    };

    let resultList = List.empty<SubOrder>();
    for (subOrder in subOrders.values()) {
      if (subOrder.orderId == orderId and subOrder.supplierId == supplierId) {
        resultList.add(subOrder);
      };
    };
    resultList.toArray();
  };

  // --- Party Queries ---
  public query ({ caller }) func getOrdersByParty(partyId : Nat) : async [Order] {
    let party = getPartyInternal(partyId);
    if (not Authorization.isAdmin(accessControlState, caller) and caller != party.principal) {
      Runtime.trap("Unauthorized: Can only view your own orders");
    };

    let partyOrderIds = partyOrdersIndex.get(partyId);
    let resultList = List.empty<Order>();
    switch (partyOrderIds) {
      case (null) { return [] };
      case (?orderIds) {
        for (orderId in orderIds.values()) {
          switch (orders.get(orderId)) {
            case (null) {};
            case (?order) { resultList.add(order) };
          };
        };
      };
    };
    resultList.toArray();
  };

  public query ({ caller }) func getPartitionedOrdersByParty(partyId : Nat) : async [Order] {
    let party = getPartyInternal(partyId);
    if (not Authorization.isAdmin(accessControlState, caller) and caller != party.principal) {
      Runtime.trap("Unauthorized: Can only view your own orders");
    };

    let resultList = List.empty<Order>();
    for (order in orders.values()) {
      if (order.partyId == partyId) {
        resultList.add(order);
      };
    };
    resultList.toArray();
  };

  // --- Other Queries ---
  public query ({ caller }) func getAllOrders() : async [Order] {
    if (not (Authorization.hasPermission(accessControlState, caller, #admin))) {
      Runtime.trap("Unauthorized: Only admins can view all orders");
    };
    orders.values().toArray().sort();
  };

  public shared ({ caller }) func updateOrderStatus(orderId : Nat, newStatus : OrderStatus) : async () {
    if (not (Authorization.hasPermission(accessControlState, caller, #admin))) {
      Runtime.trap("Unauthorized: Only admins can update order status");
    };
    switch (orders.get(orderId)) {
      case (null) { Runtime.trap("Order not found") };
      case (?order) {
        let updatedOrder = {
          order with
          status = newStatus;
        };
        orders.add(orderId, updatedOrder);
      };
    };
  };

  public shared ({ caller }) func updateSubOrderStatus(subOrderId : Nat, newStatus : OrderStatus) : async () {
    switch (subOrders.get(subOrderId)) {
      case (null) { Runtime.trap("SubOrder not found") };
      case (?subOrder) {
        let supplier = getSupplierInternal(subOrder.supplierId);
        if (not Authorization.isAdmin(accessControlState, caller) and caller != supplier.principal) {
          Runtime.trap("Unauthorized: Can only update your own suborder status");
        };
        let updatedSubOrder = {
          subOrder with
          status = newStatus;
        };
        subOrders.add(subOrderId, updatedSubOrder);
      };
    };
  };

  public query ({ caller }) func getSubOrdersForOrder(orderId : Nat) : async [SubOrder] {
    let order = getOrderInternal(orderId);
    let party = getPartyInternal(order.partyId);
    if (not Authorization.isAdmin(accessControlState, caller) and caller != party.principal) {
      Runtime.trap("Unauthorized: Can only view suborders for your own orders");
    };
    subOrders.values().toArray().filter(func(so) { so.orderId == orderId }).sort();
  };

  public query ({ caller }) func getOrderLinesBySupplier(orderId : Nat, supplierId : Nat) : async [OrderLine] {
    let order = getOrderInternal(orderId);
    let party = getPartyInternal(order.partyId);
    let supplier = getSupplierInternal(supplierId);
    if (not Authorization.isAdmin(accessControlState, caller) and caller != party.principal and caller != supplier.principal) {
      Runtime.trap("Unauthorized: Can only view order lines for your own orders or supplier assignments");
    };
    order.orderLines.filter(func(ol) { ol.supplierIdCached == supplierId });
  };
};
