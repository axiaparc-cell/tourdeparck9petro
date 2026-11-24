import { describe, expect, it } from "vitest";
import { CONTROL_POINTS, TRAILER_POINTS, controlPointsFor } from "./control-points";
import { isTrailer, vehicleGroup } from "./vehicle-types";

describe("fleet types", () => {
  it("trailers and semi-trailers are inspected with the trailer checklist", () => {
    expect(controlPointsFor("Remorque")).toBe(TRAILER_POINTS);
    expect(controlPointsFor("Semi-remorque")).toBe(TRAILER_POINTS);
  });

  it("tractors and rigid trucks use the full truck checklist", () => {
    expect(controlPointsFor("Tracteur")).toBe(CONTROL_POINTS);
    expect(controlPointsFor("Porteur")).toBe(CONTROL_POINTS);
  });

  it("vehicles are grouped as heavy trucks or trailers", () => {
    expect(vehicleGroup("Tracteur")).toBe("Poids lourds");
    expect(vehicleGroup("semi-remorque")).toBe("Remorques");
    expect(isTrailer("Porteur")).toBe(false);
  });
});
