// PrintTemplates.tsx — Print-only components for PDF/print output
// Hidden in normal view, visible only during window.print() when .active class is added via DOM
import { getAppName } from "../lib/appName";

interface SupplierOrderFormTemplateProps {
  id: string;
  supplierName: string;
  partyName: string;
  orderId: string;
  date: string;
  items: {
    name: string;
    fabricType: string;
    qty: string;
    unit: string;
    designUrl?: string;
  }[];
}

export function SupplierOrderFormTemplate({
  id,
  supplierName,
  partyName,
  orderId,
  date,
  items,
}: SupplierOrderFormTemplateProps) {
  const appName = getAppName();
  const designItems = items.filter((i) => i.designUrl);

  return (
    <>
      <div
        id={id}
        className="print-template print-page"
        style={{ fontFamily: "Arial, sans-serif", fontSize: "12px" }}
      >
        {/* Header */}
        <div
          style={{
            borderBottom: "2px solid #333",
            paddingBottom: "12px",
            marginBottom: "16px",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
            }}
          >
            <div>
              <div
                style={{
                  fontSize: "20px",
                  fontWeight: "bold",
                  color: "#1a1a2e",
                }}
              >
                {appName}
              </div>
              <div
                style={{ fontSize: "11px", color: "#666", marginTop: "2px" }}
              >
                Textile Commission Agent
              </div>
            </div>
            <div style={{ textAlign: "right" }}>
              <div
                style={{
                  fontSize: "16px",
                  fontWeight: "bold",
                  color: "#1a3a5c",
                }}
              >
                SUPPLIER ORDER FORM
              </div>
              <div
                style={{ fontSize: "11px", color: "#555", marginTop: "2px" }}
              >
                Order #{orderId}
              </div>
            </div>
          </div>
        </div>

        {/* Order Info */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: "12px",
            marginBottom: "20px",
            backgroundColor: "#f7f8fa",
            padding: "12px",
            borderRadius: "4px",
          }}
        >
          <div>
            <div
              style={{ fontSize: "10px", color: "#888", marginBottom: "2px" }}
            >
              TO SUPPLIER
            </div>
            <div style={{ fontWeight: "bold", fontSize: "14px" }}>
              {supplierName}
            </div>
          </div>
          <div>
            <div
              style={{ fontSize: "10px", color: "#888", marginBottom: "2px" }}
            >
              FOR PARTY
            </div>
            <div style={{ fontWeight: "bold", fontSize: "14px" }}>
              {partyName}
            </div>
          </div>
          <div>
            <div
              style={{ fontSize: "10px", color: "#888", marginBottom: "2px" }}
            >
              ORDER DATE
            </div>
            <div style={{ fontWeight: "600" }}>{date}</div>
          </div>
          <div>
            <div
              style={{ fontSize: "10px", color: "#888", marginBottom: "2px" }}
            >
              TOTAL ITEMS
            </div>
            <div style={{ fontWeight: "600" }}>{items.length}</div>
          </div>
        </div>

        {/* Items Table */}
        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            marginBottom: "24px",
          }}
        >
          <thead>
            <tr style={{ backgroundColor: "#1a3a5c", color: "#fff" }}>
              <th
                style={{
                  padding: "8px 10px",
                  textAlign: "left",
                  fontSize: "11px",
                  fontWeight: "600",
                }}
              >
                #
              </th>
              <th
                style={{
                  padding: "8px 10px",
                  textAlign: "left",
                  fontSize: "11px",
                  fontWeight: "600",
                }}
              >
                Item Name
              </th>
              <th
                style={{
                  padding: "8px 10px",
                  textAlign: "left",
                  fontSize: "11px",
                  fontWeight: "600",
                }}
              >
                Fabric Type
              </th>
              <th
                style={{
                  padding: "8px 10px",
                  textAlign: "right",
                  fontSize: "11px",
                  fontWeight: "600",
                }}
              >
                Qty
              </th>
              <th
                style={{
                  padding: "8px 10px",
                  textAlign: "left",
                  fontSize: "11px",
                  fontWeight: "600",
                }}
              >
                Unit
              </th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, rowNum) => (
              <tr
                key={`${item.name}-${item.qty}-${rowNum}`}
                style={{
                  backgroundColor: rowNum % 2 === 0 ? "#fff" : "#f9f9fb",
                  borderBottom: "1px solid #e5e7eb",
                }}
              >
                <td
                  style={{
                    padding: "7px 10px",
                    color: "#888",
                    fontSize: "11px",
                  }}
                >
                  {rowNum + 1}
                </td>
                <td style={{ padding: "7px 10px", fontWeight: "500" }}>
                  {item.name}
                </td>
                <td style={{ padding: "7px 10px", color: "#555" }}>
                  {item.fabricType || "\u2014"}
                </td>
                <td
                  style={{
                    padding: "7px 10px",
                    textAlign: "right",
                    fontWeight: "bold",
                  }}
                >
                  {item.qty}
                </td>
                <td style={{ padding: "7px 10px", color: "#555" }}>
                  {item.unit}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Footer */}
        <div
          style={{
            borderTop: "1px solid #ddd",
            paddingTop: "12px",
            display: "flex",
            justifyContent: "space-between",
            fontSize: "10px",
            color: "#888",
          }}
        >
          <div>Generated by {appName}</div>
          <div>Please arrange dispatch. Thank you.</div>
        </div>
      </div>

      {/* Design Sheet Page — separate div with its own ID so it also becomes active */}
      {designItems.length > 0 && (
        <DesignSheetPage
          id={`${id}-designs`}
          title={`Design Reference — Order #${orderId} (${supplierName})`}
          appName={appName}
          items={designItems}
        />
      )}
    </>
  );
}

interface PartyOrderConfirmationTemplateProps {
  id: string;
  partyName: string;
  orderId: string;
  date: string;
  supplierGroups: {
    supplierName: string;
    items: {
      name: string;
      fabricType: string;
      qty: string;
      unit: string;
      designUrl?: string;
    }[];
  }[];
}

export function PartyOrderConfirmationTemplate({
  id,
  partyName,
  orderId,
  date,
  supplierGroups,
}: PartyOrderConfirmationTemplateProps) {
  const appName = getAppName();
  const totalItems = supplierGroups.reduce((sum, g) => sum + g.items.length, 0);
  const allDesignItems = supplierGroups
    .flatMap((g) => g.items)
    .filter((i) => i.designUrl);

  return (
    <>
      <div
        id={id}
        className="print-template print-page"
        style={{ fontFamily: "Arial, sans-serif", fontSize: "12px" }}
      >
        {/* Header */}
        <div
          style={{
            borderBottom: "2px solid #333",
            paddingBottom: "12px",
            marginBottom: "16px",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
            }}
          >
            <div>
              <div
                style={{
                  fontSize: "20px",
                  fontWeight: "bold",
                  color: "#1a1a2e",
                }}
              >
                {appName}
              </div>
              <div
                style={{ fontSize: "11px", color: "#666", marginTop: "2px" }}
              >
                Textile Commission Agent
              </div>
            </div>
            <div style={{ textAlign: "right" }}>
              <div
                style={{
                  fontSize: "16px",
                  fontWeight: "bold",
                  color: "#1a5c3a",
                }}
              >
                ORDER CONFIRMATION
              </div>
              <div
                style={{ fontSize: "11px", color: "#555", marginTop: "2px" }}
              >
                Order #{orderId}
              </div>
            </div>
          </div>
        </div>

        {/* Order Info */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr 1fr",
            gap: "12px",
            marginBottom: "20px",
            backgroundColor: "#f7f8fa",
            padding: "12px",
            borderRadius: "4px",
          }}
        >
          <div>
            <div
              style={{ fontSize: "10px", color: "#888", marginBottom: "2px" }}
            >
              PARTY
            </div>
            <div style={{ fontWeight: "bold", fontSize: "14px" }}>
              {partyName}
            </div>
          </div>
          <div>
            <div
              style={{ fontSize: "10px", color: "#888", marginBottom: "2px" }}
            >
              ORDER DATE
            </div>
            <div style={{ fontWeight: "600" }}>{date}</div>
          </div>
          <div>
            <div
              style={{ fontSize: "10px", color: "#888", marginBottom: "2px" }}
            >
              TOTAL ITEMS
            </div>
            <div style={{ fontWeight: "600" }}>{totalItems}</div>
          </div>
        </div>

        {/* Supplier Groups */}
        {supplierGroups.map((group) => (
          <div key={group.supplierName} style={{ marginBottom: "20px" }}>
            <div
              style={{
                backgroundColor: "#1a3a5c",
                color: "#fff",
                padding: "6px 10px",
                fontSize: "12px",
                fontWeight: "bold",
                marginBottom: "0",
              }}
            >
              {group.supplierName}
            </div>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ backgroundColor: "#e8edf4" }}>
                  <th
                    style={{
                      padding: "6px 10px",
                      textAlign: "left",
                      fontSize: "10px",
                      fontWeight: "600",
                      color: "#555",
                    }}
                  >
                    #
                  </th>
                  <th
                    style={{
                      padding: "6px 10px",
                      textAlign: "left",
                      fontSize: "10px",
                      fontWeight: "600",
                      color: "#555",
                    }}
                  >
                    Item Name
                  </th>
                  <th
                    style={{
                      padding: "6px 10px",
                      textAlign: "left",
                      fontSize: "10px",
                      fontWeight: "600",
                      color: "#555",
                    }}
                  >
                    Fabric Type
                  </th>
                  <th
                    style={{
                      padding: "6px 10px",
                      textAlign: "right",
                      fontSize: "10px",
                      fontWeight: "600",
                      color: "#555",
                    }}
                  >
                    Qty
                  </th>
                  <th
                    style={{
                      padding: "6px 10px",
                      textAlign: "left",
                      fontSize: "10px",
                      fontWeight: "600",
                      color: "#555",
                    }}
                  >
                    Unit
                  </th>
                </tr>
              </thead>
              <tbody>
                {group.items.map((item, rowNum) => (
                  <tr
                    key={`${item.name}-${item.qty}-${rowNum}`}
                    style={{
                      backgroundColor: rowNum % 2 === 0 ? "#fff" : "#f9f9fb",
                      borderBottom: "1px solid #e5e7eb",
                    }}
                  >
                    <td
                      style={{
                        padding: "6px 10px",
                        color: "#888",
                        fontSize: "11px",
                      }}
                    >
                      {rowNum + 1}
                    </td>
                    <td style={{ padding: "6px 10px", fontWeight: "500" }}>
                      {item.name}
                    </td>
                    <td style={{ padding: "6px 10px", color: "#555" }}>
                      {item.fabricType || "\u2014"}
                    </td>
                    <td
                      style={{
                        padding: "6px 10px",
                        textAlign: "right",
                        fontWeight: "bold",
                      }}
                    >
                      {item.qty}
                    </td>
                    <td style={{ padding: "6px 10px", color: "#555" }}>
                      {item.unit}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}

        {/* Footer */}
        <div
          style={{
            borderTop: "1px solid #ddd",
            paddingTop: "12px",
            display: "flex",
            justifyContent: "space-between",
            fontSize: "10px",
            color: "#888",
          }}
        >
          <div>Generated by {appName}</div>
          <div>Thank you for your order.</div>
        </div>
      </div>

      {/* Design Sheet Page */}
      {allDesignItems.length > 0 && (
        <DesignSheetPage
          id={`${id}-designs`}
          title={`Design Reference — Order #${orderId} for ${partyName}`}
          appName={appName}
          items={allDesignItems}
        />
      )}
    </>
  );
}

// ---- Design Sheet Component ----
interface DesignSheetPageProps {
  id: string;
  title: string;
  appName: string;
  items: { name: string; qty: string; unit: string; designUrl?: string }[];
}

function DesignSheetPage({ id, title, appName, items }: DesignSheetPageProps) {
  return (
    <div
      id={id}
      className="print-template print-page"
      style={{ fontFamily: "Arial, sans-serif", fontSize: "12px" }}
    >
      {/* Header */}
      <div
        style={{
          borderBottom: "2px solid #333",
          paddingBottom: "12px",
          marginBottom: "20px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
        }}
      >
        <div>
          <div
            style={{ fontSize: "20px", fontWeight: "bold", color: "#1a1a2e" }}
          >
            {appName}
          </div>
          <div style={{ fontSize: "11px", color: "#666", marginTop: "2px" }}>
            Textile Commission Agent
          </div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div
            style={{ fontSize: "16px", fontWeight: "bold", color: "#7c3aed" }}
          >
            DESIGN REFERENCE SHEET
          </div>
          <div style={{ fontSize: "11px", color: "#555", marginTop: "2px" }}>
            {title}
          </div>
        </div>
      </div>

      {/* Design Grid */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(3, 1fr)",
          gap: "20px",
        }}
      >
        {items.map((item, idx) =>
          item.designUrl ? (
            <div
              key={`${item.name}-${idx}`}
              style={{
                border: "1px solid #e5e7eb",
                borderRadius: "6px",
                overflow: "hidden",
                pageBreakInside: "avoid",
              }}
            >
              <img
                src={item.designUrl}
                alt={item.name}
                style={{
                  width: "100%",
                  height: "160px",
                  objectFit: "cover",
                  display: "block",
                }}
              />
              <div style={{ padding: "8px 10px", backgroundColor: "#f7f8fa" }}>
                <div style={{ fontWeight: "bold", fontSize: "12px" }}>
                  {item.name}
                </div>
                <div
                  style={{ fontSize: "11px", color: "#666", marginTop: "2px" }}
                >
                  Qty: {item.qty} {item.unit}
                </div>
              </div>
            </div>
          ) : null,
        )}
      </div>

      {/* Footer */}
      <div
        style={{
          borderTop: "1px solid #ddd",
          paddingTop: "10px",
          marginTop: "24px",
          fontSize: "10px",
          color: "#888",
        }}
      >
        Generated by {appName} &mdash; Design Reference Sheet
      </div>
    </div>
  );
}
