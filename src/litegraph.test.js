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
        expect(consoleSpy).toBeCalledTimes(1);
        expect(consoleSpy).toBeCalledWith(
            expect.stringContaining("has onPropertyChange method")
        );
        expect(consoleSpy).toBeCalledWith(expect.stringContaining("math/sum"));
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

describe("checkNodeTypes hot-swap", () => {
    let lg;

    beforeEach(() => {
        jest.resetModules();
        lg = require("./litegraph");
        jest.spyOn(console, "log").mockImplementation(() => {});
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    test("transfers _waiting_actions and runtime properties during swap", () => {
        function NodeV1() {
            this.addInput("trigger", lg.LiteGraph.ACTION);
            this.addOutput("out", lg.LiteGraph.EVENT);
            this.addOutput("out2", lg.LiteGraph.EVENT);
            this.properties = { answer: 41 };
            this.credit = 73;
        }
        NodeV1.title = "TestNode";
        NodeV1.prototype.onExecute = function () {};
        NodeV1.prototype.onAction = function (action, param, options) {
            this.last_action = action;
            this.last_param = param;
            this.triggerSlot(0, param, null, options);
            this.triggerSlot(1, param, null, options);
        };

        lg.LiteGraph.registerNodeType("test/plugin_swap", NodeV1);

        var graph = new lg.LGraph();
        var node = lg.LiteGraph.createNode("test/plugin_swap");
        graph.add(node);

        var consumer1called = 0;
        var consumer2called = 0;
        function Consumer() {
            this.addInput("in", lg.LiteGraph.ACTION);
        }
        Consumer.title = "Consumer";
        Consumer.prototype.onAction = function (action, param) {
            if (this.title === "Consumer1") consumer1called++;
            else consumer2called++;
        };
        lg.LiteGraph.registerNodeType("test/consumer", Consumer);

        var c1 = lg.LiteGraph.createNode("test/consumer");
        c1.title = "Consumer1";
        graph.add(c1);
        node.connect(0, c1, 0);

        var c2 = lg.LiteGraph.createNode("test/consumer");
        c2.title = "Consumer2";
        graph.add(c2);
        node.connect(1, c2, 0);

        node._waiting_actions = [["trigger", "hello", {}, 0]];

        expect(node._waiting_actions.length).toBe(1);
        expect(node.properties.answer).toBe(41);
        expect(node.credit).toBe(73);

        function NodeV2() {
            this.addInput("trigger", lg.LiteGraph.ACTION);
            this.addOutput("out", lg.LiteGraph.EVENT);
            this.addOutput("out2", lg.LiteGraph.EVENT);
            this.properties = { answer: 41 };
        }
        NodeV2.title = "TestNode";
        NodeV2.prototype.onExecute = function () {};
        NodeV2.prototype.onAction = function (action, param, options) {
            this.last_action_v2 = action;
            this.triggerSlot(0, param, null, options);
            this.triggerSlot(1, param, null, options);
        };
        lg.LiteGraph.registerNodeType("test/plugin_swap", NodeV2);

        graph.checkNodeTypes();

        var newNode = graph._nodes[0];
        expect(newNode.constructor).toBe(NodeV2);
        expect(newNode._waiting_actions).toBeTruthy();
        expect(newNode._waiting_actions.length).toBe(1);
        expect(newNode._waiting_actions[0][0]).toBe("trigger");
        expect(newNode._waiting_actions[0][1]).toBe("hello");
        expect(newNode.properties.answer).toBe(41);
        expect(newNode.credit).toBe(73);
        expect(newNode.inputs.length).toBe(1);
        expect(newNode.outputs.length).toBe(2);
        expect(newNode.outputs[0].links.length).toBe(1);
        expect(newNode.outputs[1].links.length).toBe(1);

        newNode.executePendingActions();

        expect(consumer1called).toBe(1);
        expect(consumer2called).toBe(1);
        expect(newNode._waiting_actions.length).toBe(0);
        expect(newNode.last_action_v2).toBe("trigger");
    });

    test("node without pending actions still swaps correctly", () => {
        function NodeV1() {
            this.addInput("in", "number");
            this.addOutput("out", "number");
            this.properties = { value: 42 };
        }
        NodeV1.title = "PlainNode";
        NodeV1.prototype.onExecute = function () {
            this.setOutputData(0, this.getInputData(0));
        };

        lg.LiteGraph.registerNodeType("test/plain_swap", NodeV1);

        var graph = new lg.LGraph();
        var node = lg.LiteGraph.createNode("test/plain_swap");
        graph.add(node);
        node.properties.value = 99;

        function NodeV2() {
            this.addInput("in", "number");
            this.addOutput("out", "number");
            this.properties = { value: 42 };
        }
        NodeV2.title = "PlainNode";
        NodeV2.prototype.onExecute = function () {
            this.setOutputData(0, this.getInputData(0) * 2);
        };
        lg.LiteGraph.registerNodeType("test/plain_swap", NodeV2);

        graph.checkNodeTypes();

        var newNode = graph._nodes[0];
        expect(newNode.constructor).toBe(NodeV2);
        expect(newNode.properties.value).toBe(99);
        expect(newNode.id).toBe(node.id);
        expect(newNode.graph).toBe(graph);
    });

    test("no swap when constructor matches", () => {
        function NodeV1() {
            this.addInput("in", "number");
            this.addOutput("out", "number");
        }
        NodeV1.title = "StableNode";
        NodeV1.prototype.onExecute = function () {};

        lg.LiteGraph.registerNodeType("test/stable", NodeV1);

        var graph = new lg.LGraph();
        var node = lg.LiteGraph.createNode("test/stable");
        graph.add(node);
        node.customData = "keep-me";

        graph.checkNodeTypes();

        expect(graph._nodes[0]).toBe(node);
        expect(node.customData).toBe("keep-me");
    });
});

