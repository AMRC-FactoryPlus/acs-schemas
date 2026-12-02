/*
 * ACS schemas
 * Tests for the Edge_Agent schema
 * Copyright 2026 University of Sheffield
 */

import assert       from "node:assert/strict";
import $fsp         from "node:fs/promises";
import $path        from "node:path";
import { test }     from "node:test";

import Ajv2020      from "ajv/dist/2020.js";
import formats      from "ajv-formats";
import YAML         from "yaml";

const SCHEMAS = $path.resolve(import.meta.dirname, "../../schemas");
const EDGE_AGENT = "urn:uuid:15360868-2f35-4b52-990b-49329fb246fe";

async function load_schemas () {
    const files = await $fsp.readdir(SCHEMAS, { recursive: true });
    const yaml = files.filter(f => f.endsWith(".yaml"));
    return Promise.all(yaml.map(async f =>
        YAML.parse(await $fsp.readFile($path.join(SCHEMAS, f), "utf-8"))));
}

async function compile (id) {
    const ajv = new Ajv2020({
        strictTypes: false,
        allowMatchingProperties: true,
    });
    formats(ajv);
    ajv.addKeyword({ keyword: "topLevel", metaSchema: { type: "boolean" } });
    for (const schema of await load_schemas())
        ajv.addSchema(schema);
    return ajv.getSchema(id);
}

const validate = await compile(EDGE_AGENT);

const alert = () => ({
    Schema_UUID:    "8853aa15-2228-4309-b98e-e086cefbc72c",
    Instance_UUID:  "4a4f2d1c-9f6b-4c43-9d55-6a1f5a3a0f10",
    Type:           { Sparkplug_Type: "String", Record_To_Historian: true },
    Active:         { Sparkplug_Type: "Boolean", Record_To_Historian: true },
});

const command = () => ({ Sparkplug_Type: "Boolean", Record_To_Historian: false });

/* The node metrics acs-edge publishes in its NBIRTH. */
const birth = () => ({
    Schema_UUID:        "15360868-2f35-4b52-990b-49329fb246fe",
    Instance_UUID:      "0d5a7c8e-3b1f-4e2a-8c6d-9f0e1a2b3c4d",
    Config_Revision:    "00000000-0000-0000-0000-000000000000",
    Alerts: {
        Config_Unavailable: alert(),
        Config_Invalid:     alert(),
    },
    "Node Control": {
        "Rebirth":                  command(),
        "Reload Edge Agent Config": command(),
        "Payload Compression":      command(),
    },
});

test("an agent's Node Control metrics are valid", () => {
    assert.ok(validate(birth()), JSON.stringify(validate.errors));
});

test("an agent without Node Control metrics is still valid", () => {
    const instance = birth();
    delete instance["Node Control"];
    assert.ok(validate(instance), JSON.stringify(validate.errors));
});

for (const name of ["Rebirth", "Reload Edge Agent Config", "Payload Compression"]) {
    test(`Node Control/${name} must be a Boolean`, () => {
        const instance = birth();
        instance["Node Control"][name].Sparkplug_Type = "String";
        assert.equal(validate(instance), false);
    });
}
