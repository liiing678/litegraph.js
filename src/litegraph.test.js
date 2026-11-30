describe("register node types", () => {
    let lg;
    let Sum;

    beforeEach(() => {
        jest.resetModules();
        lg = require("./litegraph");
        Sum = function Sum() {
            this.addInput("a", "number");
            this.addInput("b", "number");
            this.addOutput("sum", "number");
        };
        Sum.prototype.onExecute = function (a, b) {
            this.setOutputData(0, a + b);
        };
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    test("normal case", () => {
        lg.LiteGraph.registerNodeType("math/sum", Sum);

        let node = lg.LiteGraph.registered_node_types["math/sum"];
        expect(node).toBeTruthy();
        expect(node.type).toBe("math/sum");
        expect(node.title).toBe("Sum");
        expect(node.category).toBe("math");
        expect(node.prototype.configure).toBe(
            lg.LGraphNode.prototype.configure
        );
    });

    test("callback triggers", () => {
        const consoleSpy = jest
            .spyOn(console, "log")
            .mockImplementation(() => {});

        lg.LiteGraph.onNodeTypeRegistered = jest.fn();
        lg.LiteGraph.onNodeTypeReplaced = jest.fn();
        lg.LiteGraph.registerNodeType("math/sum", Sum);
        expect(lg.LiteGraph.onNodeTypeRegistered).toHaveBeenCalled();
        expect(lg.LiteGraph.onNodeTypeReplaced).not.toHaveBeenCalled();
        lg.LiteGraph.registerNodeType("math/sum", Sum);
        expect(lg.LiteGraph.onNodeTypeReplaced).toHaveBeenCalled();
        expect(consoleSpy).toHaveBeenCalledWith(
            expect.stringMatching("replacing node type")
        );
        expect(consoleSpy).toHaveBeenCalledWith(
            expect.stringMatching("math/sum")
        );
    });

    test("node with title", () => {
        Sum.title = "The sum title";
        lg.LiteGraph.registerNodeType("math/sum", Sum);
        let node = lg.LiteGraph.registered_node_types["math/sum"];
        expect(node.title).toBe("The sum title");
        expect(node.title).not.toBe(node.name);
    });

    test("handle error simple object", () => {
        expect(() =>
            lg.LiteGraph.registerNodeType("math/sum", { simple: "type" })
        ).toThrow("Cannot register a simple object");
    });

    test("check shape mapping", () => {
        lg.LiteGraph.registerNodeType("math/sum", Sum);

        const node_type = lg.LiteGraph.registered_node_types["math/sum"];
        expect(new node_type().shape).toBe(undefined);
        node_type.prototype.shape = "default";
        expect(new node_type().shape).toBe(undefined);
        node_type.prototype.shape = "box";
        expect(new node_type().shape).toBe(lg.LiteGraph.BOX_SHAPE);
        node_type.prototype.shape = "round";
        expect(new node_type().shape).toBe(lg.LiteGraph.ROUND_SHAPE);
        node_type.prototype.shape = "circle";
        expect(new node_type().shape).toBe(lg.LiteGraph.CIRCLE_SHAPE);
        node_type.prototype.shape = "card";
        expect(new node_type().shape).toBe(lg.LiteGraph.CARD_SHAPE);
        node_type.prototype.shape = "custom_shape";
        expect(new node_type().shape).toBe("custom_shape");

        // Check that also works for replaced node types
        jest.spyOn(console, "log").mockImplementation(() => {});
        function NewCalcSum(a, b) {
            return a + b;
        }
        lg.LiteGraph.registerNodeType("math/sum", NewCalcSum);
        const new_node_type = lg.LiteGraph.registered_node_types["math/sum"];
        new_node_type.prototype.shape = "box";
        expect(new new_node_type().shape).toBe(lg.LiteGraph.BOX_SHAPE);
    });

    test("onPropertyChanged warning", () => {
        const consoleSpy = jest
            .spyOn(console, "warn")
            .mockImplementation(() => {});

        Sum.prototype.onPropertyChange = true;
        lg.LiteGraph.registerNodeType("math/sum", Sum);
        expect(consoleSpy).toHaveBeenCalledTimes(1);
        expect(consoleSpy).toHaveBeenCalledWith(
            expect.stringContaining("has onPropertyChange method")
        );
        expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining("math/sum"));
    });

    test("registering supported file extensions", () => {
        expect(lg.LiteGraph.node_types_by_file_extension).toEqual({});

        // Create two node types with calc_times overriding .pdf
        Sum.supported_extensions = ["PDF", "exe", null];
        function Times() {
            this.addInput("a", "number");
            this.addInput("b", "number");
            this.addOutput("times", "number");
        }
        Times.prototype.onExecute = function (a, b) {
            this.setOutputData(0, a * b);
        };
        Times.supported_extensions = ["pdf", "jpg"];
        lg.LiteGraph.registerNodeType("math/sum", Sum);
        lg.LiteGraph.registerNodeType("math/times", Times);

        expect(
            Object.keys(lg.LiteGraph.node_types_by_file_extension).length
        ).toBe(3);
        expect(lg.LiteGraph.node_types_by_file_extension).toHaveProperty("pdf");
        expect(lg.LiteGraph.node_types_by_file_extension).toHaveProperty("exe");
        expect(lg.LiteGraph.node_types_by_file_extension).toHaveProperty("jpg");

        expect(lg.LiteGraph.node_types_by_file_extension.exe).toBe(Sum);
        expect(lg.LiteGraph.node_types_by_file_extension.pdf).toBe(Times);
        expect(lg.LiteGraph.node_types_by_file_extension.jpg).toBe(Times);
    });

    test("register in/out slot types", () => {
        expect(lg.LiteGraph.registered_slot_in_types).toEqual({});
        expect(lg.LiteGraph.registered_slot_out_types).toEqual({});

        // Test slot type registration with first type
        lg.LiteGraph.auto_load_slot_types = true;
        lg.LiteGraph.registerNodeType("math/sum", Sum);
        expect(lg.LiteGraph.registered_slot_in_types).toEqual({
            number: { nodes: ["math/sum"] },
        });
        expect(lg.LiteGraph.registered_slot_out_types).toEqual({
            number: { nodes: ["math/sum"] },
        });

        // Test slot type registration with second type
        function ToInt() {
            this.addInput("string", "string");
            this.addOutput("number", "number");
        };
        ToInt.prototype.onExecute = function (str) {
            this.setOutputData(0, Number(str));
        };
        lg.LiteGraph.registerNodeType("basic/to_int", ToInt);
        expect(lg.LiteGraph.registered_slot_in_types).toEqual({
            number: { nodes: ["math/sum"] },
            string: { nodes: ["basic/to_int"] },
        });
        expect(lg.LiteGraph.registered_slot_out_types).toEqual({
            number: { nodes: ["math/sum", "basic/to_int"] },
        });
    });
});

describe("unregister node types", () => {
    let lg;
    let Sum;

    beforeEach(() => {
        jest.resetModules();
        lg = require("./litegraph");
        Sum = function Sum() {
            this.addInput("a", "number");
            this.addInput("b", "number");
            this.addOutput("sum", "number");
        };
        Sum.prototype.onExecute = function (a, b) {
            this.setOutputData(0, a + b);
        };
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    test("remove by name", () => {
        lg.LiteGraph.registerNodeType("math/sum", Sum);
        expect(lg.LiteGraph.registered_node_types["math/sum"]).toBeTruthy();

        lg.LiteGraph.unregisterNodeType("math/sum");
        expect(lg.LiteGraph.registered_node_types["math/sum"]).toBeFalsy();
    });

    test("remove by object", () => {
        lg.LiteGraph.registerNodeType("math/sum", Sum);
        expect(lg.LiteGraph.registered_node_types["math/sum"]).toBeTruthy();

        lg.LiteGraph.unregisterNodeType(Sum);
        expect(lg.LiteGraph.registered_node_types["math/sum"]).toBeFalsy();
    });

    test("try removing with wrong name", () => {
        expect(() => lg.LiteGraph.unregisterNodeType("missing/type")).toThrow(
            "node type not found: missing/type"
        );
    });

    test("no constructor name", () => {
        function BlankNode() {}
        BlankNode.constructor = {}
        lg.LiteGraph.registerNodeType("blank/node", BlankNode);
        expect(lg.LiteGraph.registered_node_types["blank/node"]).toBeTruthy()

        lg.LiteGraph.unregisterNodeType("blank/node");
        expect(lg.LiteGraph.registered_node_types["blank/node"]).toBeFalsy();
    })
});

describe("graph configure merge with keep_old", () => {
    let lg;
    let Source, Consumer;

    beforeEach(() => {
        jest.resetModules();
        lg = require("./litegraph");

        Source = function Source() {
            this.addOutput("out", "number");
        };
        Source.prototype.onExecute = function () {
            this.setOutputData(0, 42);
        };

        Consumer = function Consumer() {
            this.addInput("in", "number");
        };
        Consumer.prototype.onExecute = function (val) {
            this._last_val = val;
        };
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    test("merge fragment into scene does not delete existing scene links", () => {
        lg.LiteGraph.registerNodeType("test/source", Source);
        lg.LiteGraph.registerNodeType("test/consumer", Consumer);

        var graph = new lg.LGraph();
        var src = lg.LiteGraph.createNode("test/source");
        src.id = 1;
        graph.add(src);
        var cons = lg.LiteGraph.createNode("test/consumer");
        cons.id = 2;
        graph.add(cons);
        src.connect(0, cons, 0);
        expect(Object.keys(graph.links).length).toBe(1);

        var frag = new lg.LGraph();
        var fsrc = lg.LiteGraph.createNode("test/source");
        fsrc.id = 1;
        frag.add(fsrc);
        var fcons = lg.LiteGraph.createNode("test/consumer");
        fcons.id = 3;
        frag.add(fcons);
        fsrc.connect(0, fcons, 0);

        var frag_data = frag.serialize();

        graph.configure(frag_data, true);

        expect(graph._nodes.length).toBe(4);

        var links = [];
        for (var lid in graph.links) {
            links.push(graph.links[lid]);
        }
        expect(links.length).toBe(2);

        var orig_link = links.find(function(l) {
            return l.origin_id === 1 && l.target_id === 2;
        });
        expect(orig_link).toBeTruthy();

        var frag_link = links.find(function(l) {
            return l !== orig_link;
        });
        expect(frag_link).toBeTruthy();
        expect(frag_link.origin_id).not.toBe(1);
        // target_id may be 3 if it did not conflict with existing nodes
        expect(frag_link.origin_id).not.toBe(1);

        var all_node_ids = graph._nodes.map(function(n) { return n.id; });
        expect(all_node_ids).toContain(frag_link.origin_id);
        expect(all_node_ids).toContain(frag_link.target_id);
    });

    test("repeated merge does not create duplicate objects", () => {
        lg.LiteGraph.registerNodeType("test/source", Source);
        lg.LiteGraph.registerNodeType("test/consumer", Consumer);

        var graph = new lg.LGraph();
        var src = lg.LiteGraph.createNode("test/source");
        src.id = 1;
        graph.add(src);
        var cons = lg.LiteGraph.createNode("test/consumer");
        cons.id = 2;
        graph.add(cons);
        src.connect(0, cons, 0);

        var frag = new lg.LGraph();
        var fsrc = lg.LiteGraph.createNode("test/source");
        fsrc.id = 1;
        frag.add(fsrc);
        var fcons = lg.LiteGraph.createNode("test/consumer");
        fcons.id = 3;
        frag.add(fcons);
        fsrc.connect(0, fcons, 0);
        var frag_data = frag.serialize();

        graph.configure(frag_data, true);
        var nodeCount1 = graph._nodes.length;
        var linkCount1 = Object.keys(graph.links).length;

        // Re-serialize fragment for fresh data (avoids mutation from first merge)
        var frag2 = new lg.LGraph();
        var fsrc2 = lg.LiteGraph.createNode("test/source");
        fsrc2.id = 1;
        frag2.add(fsrc2);
        var fcons2 = lg.LiteGraph.createNode("test/consumer");
        fcons2.id = 3;
        frag2.add(fcons2);
        fsrc2.connect(0, fcons2, 0);
        var frag_data2 = frag2.serialize();

        graph.configure(frag_data2, true);
        var nodeCount2 = graph._nodes.length;
        var linkCount2 = Object.keys(graph.links).length;

        expect(nodeCount2).toBe(nodeCount1 + 2);
        expect(linkCount2).toBe(linkCount1 + 1);

        var ids = {};
        for (var i = 0; i < graph._nodes.length; i++) {
            var nid = graph._nodes[i].id;
            expect(ids[nid]).toBeUndefined();
            ids[nid] = true;
        }
    });

    test("save and reopen after merge preserves topology", () => {
        lg.LiteGraph.registerNodeType("test/source", Source);
        lg.LiteGraph.registerNodeType("test/consumer", Consumer);

        var graph = new lg.LGraph();
        var src = lg.LiteGraph.createNode("test/source");
        src.id = 1;
        graph.add(src);
        var cons = lg.LiteGraph.createNode("test/consumer");
        cons.id = 2;
        graph.add(cons);
        src.connect(0, cons, 0);

        var frag = new lg.LGraph();
        var fsrc = lg.LiteGraph.createNode("test/source");
        fsrc.id = 1;
        frag.add(fsrc);
        var fcons = lg.LiteGraph.createNode("test/consumer");
        fcons.id = 3;
        frag.add(fcons);
        fsrc.connect(0, fcons, 0);
        var frag_data = frag.serialize();

        // Re-serialize fragment for fresh data
        var frag_s = new lg.LGraph();
        var fsrc_s = lg.LiteGraph.createNode("test/source");
        fsrc_s.id = 1;
        frag_s.add(fsrc_s);
        var fcons_s = lg.LiteGraph.createNode("test/consumer");
        fcons_s.id = 3;
        frag_s.add(fcons_s);
        fsrc_s.connect(0, fcons_s, 0);
        var frag_data_s = frag_s.serialize();

        graph.configure(frag_data_s, true);

        var merged_data = graph.serialize();

        var graph2 = new lg.LGraph();
        graph2.configure(merged_data);

        expect(graph2._nodes.length).toBe(graph._nodes.length);
        expect(Object.keys(graph2.links).length).toBe(Object.keys(graph.links).length);

        var has_orig = false;
        for (var lid in graph2.links) {
            var l = graph2.links[lid];
            if (l.origin_id === 1 && l.target_id === 2) {
                has_orig = true;
                break;
            }
        }
        expect(has_orig).toBe(true);

        var cloned_links = 0;
        for (var lid2 in graph2.links) {
            var l2 = graph2.links[lid2];
            if (l2.origin_id !== 1 || l2.target_id !== 2) {
                cloned_links++;
            }
        }
        expect(cloned_links).toBe(1);
    });
});
