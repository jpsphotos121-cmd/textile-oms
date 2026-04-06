import type { Principal } from "@icp-sdk/core/principal";
export interface Some<T> {
    __kind__: "Some";
    value: T;
}
export interface None {
    __kind__: "None";
}
export type Option<T> = Some<T> | None;
export interface SubOrder {
    id: bigint;
    status: OrderStatus;
    orderId: bigint;
    orderLines: Array<OrderLine>;
    supplierId: bigint;
}
export type Time = bigint;
export interface OrderLineInput {
    itemId: bigint;
    quantity: bigint;
}
export interface Party {
    id: bigint;
    principal: Principal;
    contact: string;
    gstNumber: string;
    name: string;
    address: string;
}
export interface Item {
    id: bigint;
    fabricType: string;
    name: string;
    unit: string;
    pricePerUnit: number;
    supplierId: bigint;
}
export interface SupplierOrderEntry {
    orderLineIds: Array<bigint>;
    supplierId: bigint;
}
export interface CreateOrderInput {
    orderLines: Array<OrderLineInput>;
    partyId: bigint;
}
export interface Supplier {
    id: bigint;
    principal: Principal;
    contact: string;
    name: string;
    address: string;
    specialization: string;
}
export interface OrderLine {
    itemId: bigint;
    supplierIdCached: bigint;
    unit: string;
    quantity: bigint;
}
export interface UserProfile {
    name: string;
    entityType: {
        __kind__: "admin";
        admin: null;
    } | {
        __kind__: "supplier";
        supplier: bigint;
    } | {
        __kind__: "party";
        party: bigint;
    };
}
export interface UserEntry {
    principal: Principal;
    role: string;
    profile: UserProfile | null;
}
export interface Order {
    id: bigint;
    status: OrderStatus;
    supplierIds: Array<bigint>;
    date: Time;
    orderLines: Array<OrderLine>;
    partyId: bigint;
}
export enum OrderStatus {
    partiallyDispatched = "partiallyDispatched",
    cancelled = "cancelled",
    pending = "pending",
    sentToSupplier = "sentToSupplier",
    fullyDispatched = "fullyDispatched"
}
export enum UserRole {
    admin = "admin",
    user = "user",
    guest = "guest"
}
export interface backendInterface {
    assignCallerUserRole(user: Principal, role: UserRole): Promise<void>;
    createItem(item: Item): Promise<bigint>;
    createOrder(input: CreateOrderInput): Promise<bigint>;
    createParty(party: Party): Promise<bigint>;
    createSupplier(supplier: Supplier): Promise<bigint>;
    deleteItem(itemId: bigint): Promise<void>;
    deleteParty(partyId: bigint): Promise<void>;
    deleteSupplier(supplierId: bigint): Promise<void>;
    getAllItems(): Promise<Array<Item>>;
    getAllOrders(): Promise<Array<Order>>;
    getAllParties(): Promise<Array<Party>>;
    getAllSuppliers(): Promise<Array<Supplier>>;
    getCallerUserProfile(): Promise<UserProfile | null>;
    getCallerUserRole(): Promise<UserRole>;
    getItem(itemId: bigint): Promise<Item>;
    getOrder(orderId: bigint): Promise<Order>;
    getOrderLinesBySupplier(orderId: bigint, supplierId: bigint): Promise<Array<OrderLine>>;
    getOrdersByParty(partyId: bigint): Promise<Array<Order>>;
    getOrdersBySupplier(supplierId: bigint): Promise<Array<Order>>;
    getPartitionedOrdersByParty(partyId: bigint): Promise<Array<Order>>;
    getParty(partyId: bigint): Promise<Party>;
    getSubOrdersBySupplier(supplierId: bigint): Promise<Array<SubOrder>>;
    getSubOrdersForOrder(orderId: bigint): Promise<Array<SubOrder>>;
    getSubOrdersForPartitionedOrder(orderId: bigint, supplierId: bigint): Promise<Array<SubOrder>>;
    getSupplier(supplierId: bigint): Promise<Supplier>;
    getSupplierIdsByOrder(orderId: bigint): Promise<Array<bigint>>;
    getSupplierOrderLineMap(orderId: bigint): Promise<Array<SupplierOrderEntry>>;
    getUserProfile(user: Principal): Promise<UserProfile | null>;
    getAllUsers(): Promise<Array<UserEntry>>;
    revokeUserAccess(user: Principal): Promise<void>;
    revokeUserProfile(user: Principal): Promise<void>;
    isCallerAdmin(): Promise<boolean>;
    saveCallerUserProfile(profile: UserProfile): Promise<void>;
    updateItem(itemId: bigint, item: Item): Promise<void>;
    updateOrderStatus(orderId: bigint, newStatus: OrderStatus): Promise<void>;
    updateParty(partyId: bigint, party: Party): Promise<void>;
    updateSubOrderStatus(subOrderId: bigint, newStatus: OrderStatus): Promise<void>;
    updateSupplier(supplierId: bigint, supplier: Supplier): Promise<void>;
    // Design photo methods
    saveItemDesignPhotos(itemId: bigint, urls: Array<string>): Promise<void>;
    getItemDesignPhotos(itemId: bigint): Promise<Array<string>>;
    getAllItemDesignPhotos(): Promise<Array<[bigint, Array<string>]>>;
}
