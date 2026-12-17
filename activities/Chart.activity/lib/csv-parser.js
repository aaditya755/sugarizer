const CSVParser = {
	_detectDelimiter: function (lines) {
		const delimiters = [",", "\t", ";", "|"];
		let detectedDelimiter = "";
		let maxCount = 0;

		lines = lines.slice(0, 4);
		delimiters.forEach((delimiter) => {
			let delimiterCount = 0;
			lines.forEach((line) => {
				// check delimiter outside of quoted strings
				delimiterCount += line
					.split('"')
					.filter((_, index) => index % 2 === 0)
					.join("")
					.split(delimiter).length;
			});

			if (delimiterCount > maxCount) {
				maxCount = delimiterCount;
				detectedDelimiter = delimiter;
			}
		});

		return detectedDelimiter;
	},

	_uniquify: function(headers) {
		let count = {};
		headers.forEach((key, i) => {
			if (key === "") {
				count[key] = (count[key] || 0) + 1;
				headers[i] = `__${count[key]}`;
			} else if (count.hasOwnProperty(key)) {
				headers[i] = `${key}__${count[key]++}`;
			} else {
				count[key] = 1;
			}
		});
	},

	// Split the header line, keeping a delimiter that is inside quotes
	_splitHeader: function (line, delimiter) {
		const headers = [];
		let value = "";
		let inQuotes = false;
		for (let i = 0; i < line.length; i++) {
			const char = line[i];
			if (char === '"') {
				if (inQuotes && line[i + 1] === '"') {
					value += '"';
					i++;
				} else {
					inQuotes = !inQuotes;
				}
			} else if (char === delimiter && !inQuotes) {
				headers.push(value.trim());
				value = "";
			} else {
				value += char;
			}
		}
		headers.push(value.trim());
		return headers;
	},

	_escapeField: function (value, delimiter) {
		if (typeof value !== "string") return value;
		if (value.includes(delimiter) || value.includes('"') || /[\r\n]/.test(value)) {
			return `"${value.replace(/"/g, '""')}"`;
		}
		return value;
	},

	_convertToJSON: function (lines, delimiter) {
		const data = [];

		const headers = this._splitHeader(lines[0], delimiter);
		this._uniquify(headers)
		let multilineField = false;
		let value = "";
		let inQuotes = true;
		let currentIndex = 0;
		let row = {};

		for (let i = 1; i < lines.length; i++) {
			const currentLine = lines[i];
			if (!multilineField) {
				currentIndex = 0;
				inQuotes = false;
				value = "";
				row = {};
			}

			for (let j = 0; j < currentLine.length; j++) {
				const currentChar = currentLine[j];
				const nextChar = currentLine[j + 1];

				if (currentChar === '"') {
					// Ending quote
					if (j === currentLine.length - 1) {
						if (multilineField) multilineField = false;
						value = value.trim();
						row[headers[currentIndex]] = value;
						// Preserve ""quote text""
					} else if (inQuotes && nextChar === '"') {
						j++;
						value += '"';
					} else {
						if (multilineField) multilineField = false;
						inQuotes = !inQuotes;
					}
				} else if (currentChar === delimiter && !inQuotes) {
					value = value.trim();
					row[headers[currentIndex]] = value;
					value = "";
					currentIndex++;
					
					if (j === currentLine.length - 1) row[headers[currentIndex]] = "";
				} else {
					value += currentChar;
					// Ending without quote
					if (j === currentLine.length - 1) {
						if (!inQuotes) {
							value = value.trim();
							row[headers[currentIndex]] = value;
						} else {
							multilineField = true;
							value += " ";
						}
					}
				}
			}

			if (!multilineField) data.push(row);
		}
		return { headers, data };
	},

	csvToJson: function (csvContent, delimiter) {
		const lines = csvContent.trim().split(/\r\n|\n|\r/);
		delimiter = delimiter || this._detectDelimiter(lines);
		return this._convertToJSON(lines, delimiter);
	},

	jsonToCsv: function (jsonObj, headers, delimiter = ",") {
		if (!jsonObj.length) return;

		if (!headers) headers = Object.keys(jsonObj[0]);
		else headers = [...headers];
		
		this._uniquify(headers);

		let csvContent = headers.map((header) => this._escapeField(header, delimiter)).join(delimiter) + "\n";
		let keys = headers;
		jsonObj.forEach((obj) => {
			let row = [];
			keys.forEach(key => {
				row.push(this._escapeField(obj[key], delimiter));
			});
			csvContent += row.join(delimiter) + "\n";
		})
		return csvContent;
	}
};
