import { COUNTRY_META, RESERVED_DOMAINS } from "./pools";
import { SCENARIO_POOLS } from "./scenario-pools";
import { dateBetween, intBetween, pick } from "./random";
import { makePersonName } from "./names";
import type { GeneratorConfig } from "./types";

type Row = Record<string, string | number | boolean | null>;

export function buildScenarioRow(
  rng: () => number,
  cfg: GeneratorConfig,
  index: number,
): Row | null {
  const meta = COUNTRY_META[cfg.country];
  const date = () => dateBetween(rng, cfg.dateStart, cfg.dateEnd);

  switch (cfg.category) {
    case "saas": {
      const plan = pick(rng, SCENARIO_POOLS.saas.plans);
      return {
        subscription_id: `SYN-SUB-${String(index + 1).padStart(6, "0")}`,
        account_id: `SYN-ACC-${String(intBetween(rng, 1, Math.max(1, cfg.count))).padStart(5, "0")}`,
        organization_name: `Demo ${plan} Workspace ${String(index + 1).padStart(3, "0")}`,
        plan,
        subscription_status: pick(rng, SCENARIO_POOLS.saas.subscriptionStatuses),
        billing_cycle: pick(rng, SCENARIO_POOLS.saas.billingCycles),
        seats: intBetween(rng, 1, 250),
        mrr: intBetween(rng, Math.max(0, cfg.numMin), Math.max(0, cfg.numMax)),
        next_billing_date: date(),
        payment_status: pick(rng, SCENARIO_POOLS.saas.paymentStatuses),
      };
    }

    case "logistics": {
      const cities = meta.cities;
      const origin = pick(rng, cities);
      const destination =
        cities.length > 1
          ? pick(
              rng,
              cities.filter((city) => city !== origin),
            )
          : origin;
      return {
        shipment_id: `SYN-SHP-${String(index + 1).padStart(6, "0")}`,
        order_id: `SYN-ORD-${String(index + 1).padStart(6, "0")}`,
        warehouse_id: `SYN-WH-${String(intBetween(rng, 1, 24)).padStart(3, "0")}`,
        carrier: pick(rng, SCENARIO_POOLS.logistics.carriers),
        tracking_id: `SYN-TRK-${String(index + 1).padStart(10, "0")}`,
        origin_city: origin,
        destination_city: destination,
        shipment_status: pick(rng, SCENARIO_POOLS.logistics.statuses),
        estimated_delivery: date(),
        weight_kg: Number((rng() * 29.9 + 0.1).toFixed(2)),
      };
    }

    case "support": {
      const firstResponse = intBetween(rng, 1, 720);
      const priority = pick(rng, SCENARIO_POOLS.support.priorities);
      const slaLimit =
        priority === "urgent" ? 15 : priority === "high" ? 60 : priority === "normal" ? 240 : 480;
      const customer = makePersonName(
        rng,
        pick(rng, ["female", "male", "nonbinary"] as const),
        cfg.language,
        cfg.nameStyle,
      );
      return {
        ticket_id: `SYN-TKT-${String(index + 1).padStart(6, "0")}`,
        customer_id: `SYN-CUS-${String(intBetween(rng, 1, Math.max(1, cfg.count))).padStart(5, "0")}`,
        customer_name: `${customer.first} ${customer.last}`,
        customer_email: `customer.${index + 1}@${pick(rng, RESERVED_DOMAINS)}`,
        category: pick(rng, SCENARIO_POOLS.support.categories),
        priority,
        status: pick(rng, SCENARIO_POOLS.support.statuses),
        assigned_team: pick(rng, SCENARIO_POOLS.support.teams),
        created_at: date(),
        first_response_minutes: firstResponse,
        sla_breached: firstResponse > slaLimit,
      };
    }

    case "api_events": {
      const status = pick(rng, SCENARIO_POOLS.apiEvents.statuses);
      const trace = `SYN-TRACE-${String(index + 1).padStart(8, "0")}`;
      return {
        event_id: `SYN-EVT-${String(index + 1).padStart(8, "0")}`,
        trace_id: trace,
        service: pick(rng, SCENARIO_POOLS.apiEvents.services),
        endpoint: pick(rng, SCENARIO_POOLS.apiEvents.endpoints),
        method: pick(rng, SCENARIO_POOLS.apiEvents.methods),
        status_code: status,
        latency_ms: intBetween(rng, status >= 500 ? 250 : 8, status >= 500 ? 5000 : 1200),
        request_bytes: intBetween(rng, 50, 64000),
        timestamp: `${date()}T${String(intBetween(rng, 0, 23)).padStart(2, "0")}:${String(intBetween(rng, 0, 59)).padStart(2, "0")}:00Z`,
        payload: JSON.stringify({ synthetic: true, traceId: trace, status }),
      };
    }

    case "security": {
      const network = pick(rng, ["192.0.2", "198.51.100", "203.0.113"] as const);
      return {
        audit_event_id: `SYN-AUD-${String(index + 1).padStart(8, "0")}`,
        actor_id: `SYN-USR-${String(intBetween(rng, 1, Math.max(1, cfg.count))).padStart(5, "0")}`,
        action: pick(rng, SCENARIO_POOLS.security.actions),
        result: pick(rng, SCENARIO_POOLS.security.results),
        resource_type: pick(rng, SCENARIO_POOLS.security.resourceTypes),
        resource_id: `SYN-RES-${String(intBetween(rng, 1, 99999)).padStart(5, "0")}`,
        source_ip: `${network}.${intBetween(rng, 1, 254)}`,
        mfa_used: rng() < 0.7,
        risk_score: intBetween(rng, 0, 100),
        timestamp: `${date()}T${String(intBetween(rng, 0, 23)).padStart(2, "0")}:${String(intBetween(rng, 0, 59)).padStart(2, "0")}:00Z`,
      };
    }

    case "iot": {
      const sensor = pick(rng, SCENARIO_POOLS.iot.sensors);
      const quality = pick(rng, SCENARIO_POOLS.iot.qualities);
      const readingValue =
        quality === "out_of_range"
          ? rng() < 0.5
            ? sensor.min - Math.max(1, sensor.max - sensor.min) * rng()
            : sensor.max + Math.max(1, sensor.max - sensor.min) * rng()
          : rng() * (sensor.max - sensor.min) + sensor.min;
      return {
        reading_id: `SYN-READ-${String(index + 1).padStart(8, "0")}`,
        device_id: `SYN-DEV-${String(intBetween(rng, 1, Math.max(1, cfg.count))).padStart(5, "0")}`,
        site_id: `SYN-SITE-${String(intBetween(rng, 1, 40)).padStart(3, "0")}`,
        sensor_type: sensor.type,
        reading_value: Number(readingValue.toFixed(2)),
        unit: sensor.unit,
        quality,
        battery_percent: intBetween(rng, 5, 100),
        timestamp: `${date()}T${String(intBetween(rng, 0, 23)).padStart(2, "0")}:${String(intBetween(rng, 0, 59)).padStart(2, "0")}:00Z`,
      };
    }

    case "healthcare": {
      return {
        appointment_id: `SYN-APT-${String(index + 1).padStart(7, "0")}`,
        clinic_id: `SYN-CLINIC-${String(intBetween(rng, 1, 30)).padStart(3, "0")}`,
        department: pick(rng, SCENARIO_POOLS.healthcare.departments),
        provider_id: `SYN-PROV-${String(intBetween(rng, 1, 500)).padStart(4, "0")}`,
        appointment_status: pick(rng, SCENARIO_POOLS.healthcare.statuses),
        scheduled_date: date(),
        duration_minutes: pick(rng, [15, 20, 30, 45, 60] as const),
        room_code: `SYN-RM-${String(intBetween(rng, 1, 80)).padStart(3, "0")}`,
      };
    }

    case "insurance": {
      const requested = intBetween(rng, Math.max(1, cfg.numMin), Math.max(1, cfg.numMax));
      const status = pick(rng, SCENARIO_POOLS.insurance.statuses);
      const incidentDate = date();
      const reportEnd = incidentDate > cfg.dateEnd ? incidentDate : cfg.dateEnd;
      const approved = ["approved", "partially_approved", "paid"].includes(status)
        ? status === "partially_approved"
          ? intBetween(rng, 1, requested)
          : requested
        : 0;
      return {
        claim_id: `SYN-CLM-${String(index + 1).padStart(7, "0")}`,
        policy_id: `SYN-POL-${String(intBetween(rng, 1, Math.max(1, cfg.count))).padStart(6, "0")}`,
        claim_type: pick(rng, SCENARIO_POOLS.insurance.types),
        claim_status: status,
        incident_date: incidentDate,
        reported_date: dateBetween(rng, incidentDate, reportEnd),
        requested_amount: requested,
        approved_amount: approved,
        risk_category: pick(rng, SCENARIO_POOLS.insurance.risks),
      };
    }

    default:
      return null;
  }
}
