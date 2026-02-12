# BNF Parser Project

This project contains tools to convert standard BNF files into a JSON grammar and then parse code using that grammar in JavaScript.

## Structure
- `converter/`: Python script to convert `.bnf` files to JSON.
- `js_parser/`: JavaScript parser engine.
- `example_bnfs/`: Example BNF files.

## Usage

### 1. Convert BNF to JSON
Use the Python script to merge and convert all `.bnf` files in a folder into a single JSON grammar file.

```bash
python converter/convert_bnf.py <folder_path> --output grammar.json
```
Example:
```bash
python converter/convert_bnf.py example_bnfs --output grammar.json
```

### 2. Parse Code with JavaScript
Use the JavaScript parser to parse an input string using the generated grammar.

```bash
node js_parser/parser.js <grammar_json_path> <entry_rule> <input_string_or_file>
```
Example:
```bash
node js_parser/parser.js grammar.json expr "a+b"
```

## Format
The BNF files should follow standard BNF notation:
```bnf
<rule_name> ::= "literal" | <other_rule>
```
