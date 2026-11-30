import { describe, expect, test } from "bun:test";
import {
  resolveDepartmentFromLabels,
  resolveDepartmentFromUnitCode,
} from "../src/utils/departmentResolution";

describe("resolveDepartmentFromLabels", () => {
  test("direct code match (case-insensitive)", () => {
    expect(resolveDepartmentFromLabels("OBG")).toEqual({
      code: "OBG",
      name: "Obstetrics and Gynecology",
    });
    expect(resolveDepartmentFromLabels("med")).toEqual({
      code: "MED",
      name: "Medicine",
    });
  });

  test("embedded unit code in parentheses", () => {
    expect(resolveDepartmentFromLabels("Antenatal Clinic (OBG01)")).toEqual({
      code: "OBG",
      name: "Obstetrics and Gynecology",
    });
    expect(resolveDepartmentFromLabels("Children's Ward (PAE02)")).toEqual({
      code: "PAE",
      name: "Pediatrics",
    });
  });

  test("bare unit code", () => {
    expect(resolveDepartmentFromLabels("SUR01")).toEqual({
      code: "SUR",
      name: "Surgery",
    });
  });

  test("full department name", () => {
    expect(resolveDepartmentFromLabels("Department of Obstetrics and Gynecology")).toEqual({
      code: "OBG",
      name: "Obstetrics and Gynecology",
    });
    expect(resolveDepartmentFromLabels("department of medicine")).toEqual({
      code: "MED",
      name: "Medicine",
    });
  });

  test("ampersand name variant", () => {
    expect(resolveDepartmentFromLabels("Obstetrics & Gynecology")).toEqual({
      code: "OBG",
      name: "Obstetrics and Gynecology",
    });
  });

  test("earlier labels win; later labels used as fallback", () => {
    expect(resolveDepartmentFromLabels(null, "Antenatal Clinic (OBG01)")).toEqual({
      code: "OBG",
      name: "Obstetrics and Gynecology",
    });
    expect(resolveDepartmentFromLabels("OBG", "Antenatal Clinic (PAE01)")).toEqual({
      code: "OBG",
      name: "Obstetrics and Gynecology",
    });
  });

  test("unknown / empty labels return null", () => {
    expect(resolveDepartmentFromLabels()).toBeNull();
    expect(resolveDepartmentFromLabels(null, undefined, "")).toBeNull();
    expect(resolveDepartmentFromLabels("Unknown Clinic (XYZ01)")).toBeNull();
    expect(resolveDepartmentFromLabels("Ward Round")).toBeNull();
  });
});

describe("resolveDepartmentFromUnitCode", () => {
  test("three-letter prefix resolves", () => {
    expect(resolveDepartmentFromUnitCode("OBG01")).toEqual({
      code: "OBG",
      name: "Obstetrics and Gynecology",
    });
    expect(resolveDepartmentFromUnitCode("psyr01")).toEqual({
      code: "PSY",
      name: "Psychiatry",
    });
  });

  test("unknown prefix returns null", () => {
    expect(resolveDepartmentFromUnitCode("XYZ01")).toBeNull();
    expect(resolveDepartmentFromUnitCode("")).toBeNull();
  });
});
