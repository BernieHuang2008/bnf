const fs = require('fs');

class BNFParser {
    constructor(grammarJson) {
        this.rawGrammar = grammarJson;
        this.parsedGrammar = {};
        this.compileGrammar();
    }

    // --- Grammar Compilation Phase ---

    compileGrammar() {
        for (const [key, value] of Object.entries(this.rawGrammar)) {
            this.parsedGrammar[key] = this.parseRuleDefinition(value);
        }
    }

    parseRuleDefinition(defString) {
        // Tokenize the definition string
        // Tokens: <ident>, "literal", 'literal', |
        const tokens = [];
        const regex = /\s*(?:(<[^>]+>)|("[^"]*")|('[^']*')|(\|))/g;
        let match;
        
        while ((match = regex.exec(defString)) !== null) {
            if (match[1]) { // <ident>
                tokens.push({ type: 'NON_TERMINAL', value: match[1].slice(1, -1) });
            } else if (match[2]) { // "literal"
                tokens.push({ type: 'LITERAL', value: match[2].slice(1, -1) });
            } else if (match[3]) { // 'literal'
                tokens.push({ type: 'LITERAL', value: match[3].slice(1, -1) });
            } else if (match[4]) { // |
                tokens.push({ type: 'OR', value: '|' });
            }
        }

        // Parse tokens into structure (Choice of Sequences)
        const choices = [];
        let currentSequence = [];

        for (const token of tokens) {
            if (token.type === 'OR') {
                if (currentSequence.length > 0) {
                    choices.push(currentSequence);
                    currentSequence = [];
                }
            } else {
                currentSequence.push(token);
            }
        }
        if (currentSequence.length > 0) {
            choices.push(currentSequence);
        }

        return choices; // Array of Arrays (Array of Alternatives, each Alternative is a Sequence)
    }

    // --- Parsing Phase ---

    // Skip whitespace characters (space, tab, newline, carriage return, etc.)
    skipWhitespace(cursor) {
        while (cursor < this.input.length && /\s/.test(this.input[cursor])) {
            cursor++;
        }
        return cursor;
    }

    parse(entryRule, inputCode) {
        this.input = inputCode;
        const result = this.parseRule(entryRule, 0);
        
        if (result.success && result.cursor === inputCode.length) {
            return result.node;
        } else {
            if (result.success) {
                throw new Error(`Parsing incomplete. Stopped at ${result.cursor}, expected EOF.`);
            } else {
                throw new Error(`Syntax Error at position ${result.maxErrorCursor || 0}`);
            }
        }
    }

    parseRule(ruleName, cursor) {
        // Handle built-in terminal <unicode_char>
        if (ruleName === 'unicode_char') {
            return this.parseUnicodeChar(cursor);
        }

        const rules = this.parsedGrammar[ruleName];
        if (!rules) {
            throw new Error(`Rule <${ruleName}> not found in grammar.`);
        }

        // Try each choice (OR)
        for (const sequence of rules) {
            const seqResult = this.parseSequence(sequence, cursor);
            if (seqResult.success) {
                // Return a node for this rule
                return {
                    success: true,
                    cursor: seqResult.cursor,
                    node: {
                        type: ruleName,
                        children: seqResult.nodes
                    }
                };
            }
        }

        return { success: false, cursor: cursor };
    }

    // Parse built-in <unicode_char> terminal
    parseUnicodeChar(cursor) {
        // Skip leading whitespace
        cursor = this.skipWhitespace(cursor);
        
        if (cursor >= this.input.length) {
            return { success: false, cursor: cursor };
        }
        
        // Check if current character is NOT whitespace
        if (!/\s/.test(this.input[cursor])) {
            const char = this.input[cursor];
            return {
                success: true,
                cursor: cursor + 1,
                node: {
                    type: 'unicode_char',
                    children: [{ type: 'TERMINAL', value: char }]
                }
            };
        }
        
        return { success: false, cursor: cursor };
    }

    parseSequence(sequence, cursor) {
        let currentCursor = cursor;
        const nodes = [];

        for (const item of sequence) {
            // Skip whitespace before each item
            currentCursor = this.skipWhitespace(currentCursor);

            if (item.type === 'LITERAL') {
                if (this.input.startsWith(item.value, currentCursor)) {
                    nodes.push({ type: 'TERMINAL', value: item.value });
                    currentCursor += item.value.length;
                } else {
                    return { success: false, cursor: cursor };
                }
            } else if (item.type === 'NON_TERMINAL') {
                const result = this.parseRule(item.value, currentCursor);
                if (result.success) {
                    nodes.push(result.node);
                    currentCursor = result.cursor;
                } else {
                    return { success: false, cursor: cursor };
                }
            }
        }

        return { success: true, cursor: currentCursor, nodes: nodes };
    }
}

// Simple CLI usage if run directly
if (require.main === module) {
    const args = process.argv.slice(2);
    if (args.length < 3) {
        console.log("Usage: node parser.js <grammar.json> <entry_rule> <input_file_or_string>");
        process.exit(1);
    }

    const grammarPath = args[0];
    const entryRule = args[1];
    let inputCode = args[2];

    try {
        if (fs.existsSync(inputCode)) {
            inputCode = fs.readFileSync(inputCode, 'utf-8');
        }
    } catch(e) {
        // assume string
    }

    const grammar = JSON.parse(fs.readFileSync(grammarPath, 'utf-8'));
    const parser = new BNFParser(grammar);

    try {
        const ast = parser.parse(entryRule, inputCode);
        console.log(JSON.stringify(ast, null, 2));
    } catch (e) {
        console.error(e.message);
        process.exit(1);
    }
}

module.exports = BNFParser;
