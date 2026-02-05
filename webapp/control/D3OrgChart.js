sap.ui.define([
    "sap/ui/core/Control",
    "sap/ui/core/ResizeHandler"
], function (Control, ResizeHandler) {
    "use strict";

    return Control.extend("sap.suite.ui.commons.sample.NetworkGraphOrgChart.control.D3OrgChart", {
        metadata: {
            properties: {
                width: { type: "sap.ui.core.CSSSize", defaultValue: "100%" },
                height: { type: "sap.ui.core.CSSSize", defaultValue: "100%" },
                graphData: { type: "object", defaultValue: null },
                initialExpandLevel: { type: "int", defaultValue: 2 },
                nodeWidth: { type: "int", defaultValue: 300 },
                compact: { type: "boolean", defaultValue: false }
            },
            aggregations: {
                _html: { type: "sap.ui.core.HTML", multiple: false, visibility: "hidden" }
            },
            events: {
                nodeClick: { 
                    parameters: { 
                        nodeData: { type: "object" },
                        domRef: { type: "object" }
                    } 
                },
                nodeExpand: {
                    parameters: {
                        nodeId: { type: "string" },
                        expanded: { type: "boolean" }
                    }
                },
                chartReady: {}
            }
        },

        init: function () {
            this._chartId = this.getId() + "-chart";
            this._chart = null;
            this._scriptsLoaded = false;
            this._pendingRender = false;
        },

        renderer: {
            apiVersion: 2,
            render: function (oRm, oControl) {
                oRm.openStart("div", oControl);
                oRm.class("d3OrgChartContainer");
                oRm.style("width", oControl.getWidth());
                oRm.style("height", oControl.getHeight());
                oRm.style("position", "relative");
                oRm.openEnd();

                // Kontejner pro graf
                oRm.openStart("div");
                oRm.attr("id", oControl._chartId);
                oRm.class("d3OrgChartInner");
                oRm.style("width", "100%");
                oRm.style("height", "100%");
                oRm.openEnd();
                oRm.close("div");

                // Loading indikátor
                oRm.openStart("div");
                oRm.attr("id", oControl._chartId + "-loading");
                oRm.class("d3OrgChartLoading");
                oRm.openEnd();
                oRm.openStart("div").class("sapMBusyIndicator").openEnd();
                oRm.text("Načítání grafu...");
                oRm.close("div");
                oRm.close("div");

                oRm.close("div");
            }
        },

        onAfterRendering: function () {
            if (Control.prototype.onAfterRendering) {
                Control.prototype.onAfterRendering.apply(this, arguments);
            }

            // Registrace resize handleru
            if (!this._resizeHandlerId) {
                this._resizeHandlerId = ResizeHandler.register(this, this._onResize.bind(this));
            }

            if (!this._scriptsLoaded) {
                this._loadDependencies().then(function () {
                    this._scriptsLoaded = true;
                    this._hideLoading();
                    this._initChart();
                }.bind(this)).catch(function (err) {
                    console.error("Chyba při načítání D3 knihoven:", err);
                    this._showError("Nepodařilo se načíst graf");
                }.bind(this));
            } else if (this._pendingRender) {
                this._pendingRender = false;
                this._initChart();
            }
        },

        exit: function () {
            if (this._resizeHandlerId) {
                ResizeHandler.deregister(this._resizeHandlerId);
            }
            if (this._chart) {
                this._chart = null;
            }
        },

        _onResize: function () {
            if (this._chart && this._resizeTimeout) {
                clearTimeout(this._resizeTimeout);
            }
            this._resizeTimeout = setTimeout(function () {
                if (this._chart) {
                    this._chart.fit();
                }
            }.bind(this), 250);
        },

        _loadDependencies: function () {
            var that = this;

            return new Promise(function (resolve, reject) {
                // Kontrola, zda již jsou načtené
                if (window.d3 && window.d3.OrgChart) {
                    resolve();
                    return;
                }

                // Načtení D3 v7
                var loadD3 = new Promise(function (res, rej) {
                    if (window.d3) {
                        res();
                        return;
                    }
                    var script = document.createElement("script");
                    script.src = "https://d3js.org/d3.v7.min.js";
                    script.onload = res;
                    script.onerror = rej;
                    document.head.appendChild(script);
                });

                loadD3.then(function () {
                    // Načtení d3-org-chart
                    if (window.d3.OrgChart) {
                        resolve();
                        return;
                    }
                    var script = document.createElement("script");
                    script.src = "https://cdn.jsdelivr.net/npm/d3-org-chart@3";
                    script.onload = function () {
                        // Načtení d3-flextree (závislost)
                        var flextreeScript = document.createElement("script");
                        flextreeScript.src = "https://cdn.jsdelivr.net/npm/d3-flextree@2.1.2/build/d3-flextree.min.js";
                        flextreeScript.onload = resolve;
                        flextreeScript.onerror = reject;
                        document.head.appendChild(flextreeScript);
                    };
                    script.onerror = reject;
                    document.head.appendChild(script);
                }).catch(reject);
            });
        },

        _hideLoading: function () {
            var loadingEl = document.getElementById(this._chartId + "-loading");
            if (loadingEl) {
                loadingEl.style.display = "none";
            }
        },

        _showError: function (sMessage) {
            var loadingEl = document.getElementById(this._chartId + "-loading");
            if (loadingEl) {
                loadingEl.innerHTML = '<div class="d3OrgChartError">' + sMessage + '</div>';
            }
        },

        _initChart: function () {
            var container = document.getElementById(this._chartId);
            if (!container) {
                this._pendingRender = true;
                return;
            }

            var graphData = this.getGraphData();
            if (!graphData || !graphData.nodes || graphData.nodes.length === 0) {
                return;
            }

            var that = this;
            var chartData = this._transformData(graphData);

            // Inicializace grafu
            this._chart = new d3.OrgChart()
                .container("#" + this._chartId)
                .data(chartData)
                .rootMargin(100)
                .nodeWidth(function (d) { 
                    return that.getNodeWidth(); 
                })
                .nodeHeight(function (d) {
                    return that._calculateNodeHeight(d.data);
                })
                .childrenMargin(function (d) { return 60; })
                .compactMarginBetween(function (d) { return 35; })
                .compactMarginPair(function (d) { return 60; })
                .siblingsMargin(function (d) { return 30; })
                .neighbourMargin(function (a, b) { return 30; })
                .compact(this.getCompact())
                .linkUpdate(function (d, i, arr) {
                    d3.select(this)
                        .attr("stroke", "#94a3b8")
                        .attr("stroke-width", 2)
                        .attr("stroke-dasharray", "none");
                })
                .nodeUpdate(function (d, i, arr) {
                    d3.select(this)
                        .select(".node-rect")
                        .attr("stroke", function (d) {
                            return that._getStatusBorderColor(d.data.status);
                        })
                        .attr("stroke-width", 2)
                        .attr("rx", 8)
                        .attr("ry", 8);
                })
                .buttonContent(function (params) {
                    var icon = params.node.children ? "−" : "+";
                    var count = params.node.data._directSubordinates || 0;
                    return '<div class="d3-expand-btn">' +
                        '<span class="d3-expand-icon">' + icon + '</span>' +
                        '<span class="d3-expand-count">' + count + '</span>' +
                        '</div>';
                })
                .nodeContent(function (d) {
                    return that._renderNodeContent(d);
                })
                .onNodeClick(function (d) {
                    // Získání DOM reference pro popover
                    var nodeElement = d3.select('[data-node-id="' + d.data.id + '"]').node();
                    that.fireNodeClick({
                        nodeData: d.data,
                        domRef: nodeElement
                    });
                })
                .onExpandOrCollapse(function (d) {
                    that.fireNodeExpand({
                        nodeId: d.data.id,
                        expanded: d.children ? true : false
                    });
                });

            // Render grafu
            this._chart.render();

            // Expand do výchozí úrovně
            var expandLevel = this.getInitialExpandLevel();
            if (expandLevel > 0) {
                this._chart.expandAll();
                setTimeout(function () {
                    that._collapseToLevel(expandLevel);
                    that._chart.fit();
                    that.fireChartReady();
                }, 100);
            } else {
                this._chart.collapseAll();
                this._chart.fit();
                this.fireChartReady();
            }
        },

        _transformData: function (graphData) {
            var nodes = graphData.nodes || [];
            var lines = graphData.lines || [];

            // Vytvoření mapy uzlů
            var nodeMap = {};
            nodes.forEach(function (node) {
                nodeMap[node.id] = Object.assign({}, node, {
                    _directSubordinates: 0,
                    _totalSubordinates: 0
                });
            });

            // Přidání parentId z lines a počítání potomků
            lines.forEach(function (line) {
                if (nodeMap[line.to]) {
                    nodeMap[line.to].parentId = line.from;
                }
                if (nodeMap[line.from]) {
                    nodeMap[line.from]._directSubordinates++;
                }
            });

            // Výpočet celkového počtu potomků (rekurzivně)
            var calculateTotalSubordinates = function (nodeId) {
                var node = nodeMap[nodeId];
                if (!node) return 0;

                var total = 0;
                lines.forEach(function (line) {
                    if (line.from === nodeId) {
                        total += 1 + calculateTotalSubordinates(line.to);
                    }
                });
                node._totalSubordinates = total;
                return total;
            };

            // Najít root uzly a spočítat
            Object.keys(nodeMap).forEach(function (id) {
                if (!nodeMap[id].parentId) {
                    calculateTotalSubordinates(id);
                }
            });

            return Object.values(nodeMap);
        },

        _calculateNodeHeight: function (data) {
            var baseHeight = 80; // Základní výška pro title + description
            var attributeHeight = 0;

            if (data.attributes && data.attributes.length > 0) {
                attributeHeight = 30 + (data.attributes.length * 22); // Header + řádky
            }

            // Přidáme prostor pro tlačítka, pokud má link
            var buttonHeight = data.link ? 40 : 0;

            return baseHeight + attributeHeight + buttonHeight;
        },

        _getStatusBorderColor: function (status) {
            var colors = {
                "ContractSuccess": "#22c55e",
                "ContractWarning": "#f59e0b",
                "ContractInformation": "#3b82f6",
                "ContractInactive": "#94a3b8"
            };
            return colors[status] || "#64748b";
        },

        _getStatusBackgroundColor: function (status) {
            var colors = {
                "ContractSuccess": "#f0fdf4",
                "ContractWarning": "#fffbeb",
                "ContractInformation": "#eff6ff",
                "ContractInactive": "#f8fafc"
            };
            return colors[status] || "#ffffff";
        },

        _getStatusTextColor: function (status) {
            var colors = {
                "ContractSuccess": "#166534",
                "ContractWarning": "#b45309",
                "ContractInformation": "#1e40af",
                "ContractInactive": "#475569"
            };
            return colors[status] || "#334155";
        },

        _renderNodeContent: function (d) {
            var data = d.data;
            var width = this.getNodeWidth();
            var height = this._calculateNodeHeight(data);
            var borderColor = this._getStatusBorderColor(data.status);
            var bgColor = this._getStatusBackgroundColor(data.status);
            var textColor = this._getStatusTextColor(data.status);

            var html = '<div class="d3-node-card" data-node-id="' + data.id + '" style="' +
                'width:' + width + 'px;' +
                'height:' + height + 'px;' +
                'background:' + bgColor + ';' +
                'border:2px solid ' + borderColor + ';' +
                'border-radius:8px;' +
                'font-family:\'72\',\'72full\',Arial,Helvetica,sans-serif;' +
                'box-shadow:0 1px 3px rgba(0,0,0,0.1);' +
                'overflow:hidden;' +
                '">';

            // Header s titulem
            html += '<div class="d3-node-header" style="' +
                'padding:12px;' +
                'border-bottom:1px solid ' + borderColor + ';' +
                'background:rgba(255,255,255,0.5);' +
                '">';

            // Icon + Title row
            html += '<div style="display:flex;align-items:center;gap:8px;">';
            
            // Status indicator
            html += '<div style="' +
                'width:8px;height:8px;' +
                'border-radius:50%;' +
                'background:' + borderColor + ';' +
                'flex-shrink:0;' +
                '"></div>';

            // Title
            html += '<div style="' +
                'font-weight:600;' +
                'font-size:13px;' +
                'color:' + textColor + ';' +
                'overflow:hidden;' +
                'text-overflow:ellipsis;' +
                'white-space:nowrap;' +
                'flex:1;' +
                '" title="' + this._escapeHtml(data.title || data.id) + '">' +
                this._escapeHtml(data.title || data.id) +
                '</div>';
            html += '</div>';

            // Description
            if (data.description) {
                html += '<div style="' +
                    'font-size:11px;' +
                    'color:#64748b;' +
                    'margin-top:4px;' +
                    'overflow:hidden;' +
                    'text-overflow:ellipsis;' +
                    'white-space:nowrap;' +
                    '" title="' + this._escapeHtml(data.description) + '">' +
                    this._escapeHtml(data.description) +
                    '</div>';
            }

            html += '</div>'; // Konec headeru

            // Atributy
            if (data.attributes && data.attributes.length > 0) {
                html += '<div class="d3-node-attributes" style="' +
                    'padding:8px 12px;' +
                    'font-size:11px;' +
                    'max-height:' + (data.attributes.length * 22 + 10) + 'px;' +
                    'overflow-y:auto;' +
                    '">';

                data.attributes.forEach(function (attr) {
                    var valueColor = this._getAttributeValueColor(attr.valueStatus);
                    html += '<div style="' +
                        'display:flex;' +
                        'justify-content:space-between;' +
                        'padding:2px 0;' +
                        'gap:8px;' +
                        '">';
                    html += '<span style="color:#64748b;flex-shrink:0;">' +
                        this._escapeHtml(attr.label) + '</span>';
                    html += '<span style="' +
                        'color:' + valueColor + ';' +
                        'font-weight:500;' +
                        'text-align:right;' +
                        'overflow:hidden;' +
                        'text-overflow:ellipsis;' +
                        'white-space:nowrap;' +
                        '" title="' + this._escapeHtml(attr.value) + '">' +
                        this._escapeHtml(attr.value) + '</span>';
                    html += '</div>';
                }.bind(this));

                html += '</div>';
            }

            // Link tlačítko
            if (data.link) {
                html += '<div class="d3-node-actions" style="' +
                    'padding:8px 12px;' +
                    'border-top:1px solid ' + borderColor + ';' +
                    'background:rgba(255,255,255,0.5);' +
                    '">';
                html += '<a href="' + this._escapeHtml(data.link) + '" ' +
                    'target="_blank" ' +
                    'onclick="event.stopPropagation();" ' +
                    'class="d3-node-link" ' +
                    'style="' +
                    'display:inline-flex;' +
                    'align-items:center;' +
                    'gap:4px;' +
                    'padding:4px 10px;' +
                    'background:' + borderColor + ';' +
                    'color:white;' +
                    'text-decoration:none;' +
                    'border-radius:4px;' +
                    'font-size:11px;' +
                    'font-weight:500;' +
                    '">' +
                    '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">' +
                    '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>' +
                    '<polyline points="15 3 21 3 21 9"/>' +
                    '<line x1="10" y1="14" x2="21" y2="3"/>' +
                    '</svg>' +
                    'Otevřít odkaz' +
                    '</a>';
                html += '</div>';
            }

            // Info o potomcích
            if (data._directSubordinates > 0) {
                html += '<div style="' +
                    'position:absolute;' +
                    'bottom:4px;' +
                    'right:8px;' +
                    'font-size:10px;' +
                    'color:#94a3b8;' +
                    '">' +
                    data._directSubordinates + ' přímých / ' + data._totalSubordinates + ' celkem' +
                    '</div>';
            }

            html += '</div>';

            return html;
        },

        _getAttributeValueColor: function (status) {
            var colors = {
                "AttrSuccess": "#22c55e",
                "AttrWarning": "#f59e0b",
                "AttrError": "#ef4444",
                "AttrInfo": "#3b82f6",
                "AttrNeutral": "#94a3b8"
            };
            return colors[status] || "#334155";
        },

        _escapeHtml: function (str) {
            if (!str) return "";
            return String(str)
                .replace(/&/g, "&amp;")
                .replace(/</g, "&lt;")
                .replace(/>/g, "&gt;")
                .replace(/"/g, "&quot;")
                .replace(/'/g, "&#039;");
        },

        _collapseToLevel: function (level) {
            if (!this._chart) return;

            var that = this;
            this._chart.data().forEach(function (node) {
                var nodeLevel = that._getNodeLevel(node.id);
                if (nodeLevel >= level) {
                    that._chart.setExpanded(node.id, false);
                }
            });
            this._chart.render();
        },

        _getNodeLevel: function (nodeId) {
            var data = this._chart.data();
            var level = 0;
            var currentId = nodeId;

            while (currentId) {
                var node = data.find(function (n) { return n.id === currentId; });
                if (node && node.parentId) {
                    level++;
                    currentId = node.parentId;
                } else {
                    break;
                }
            }

            return level;
        },

        // === VEŘEJNÉ METODY ===

        setGraphData: function (oData) {
            this.setProperty("graphData", oData, true);
            if (this._chart && oData) {
                var chartData = this._transformData(oData);
                this._chart.data(chartData).render().fit();
            }
            return this;
        },

        focusOnNode: function (sNodeId, bExpand) {
            if (!this._chart) return this;

            if (bExpand) {
                // Expand všechny předky
                this._expandAncestors(sNodeId);
            }

            this._chart.setCentered(sNodeId).render();
            
            // Highlight efekt
            setTimeout(function() {
                var nodeEl = d3.select('[data-node-id="' + sNodeId + '"]');
                if (nodeEl.node()) {
                    nodeEl.style("box-shadow", "0 0 0 4px #3b82f6");
                    setTimeout(function() {
                        nodeEl.style("box-shadow", "0 1px 3px rgba(0,0,0,0.1)");
                    }, 2000);
                }
            }, 300);

            return this;
        },

        _expandAncestors: function (nodeId) {
            var data = this._chart.data();
            var currentId = nodeId;

            while (currentId) {
                var node = data.find(function (n) { return n.id === currentId; });
                if (node && node.parentId) {
                    this._chart.setExpanded(node.parentId, true);
                    currentId = node.parentId;
                } else {
                    break;
                }
            }
        },

        expandAll: function () {
            if (this._chart) {
                this._chart.expandAll().render().fit();
            }
            return this;
        },

        collapseAll: function () {
            if (this._chart) {
                this._chart.collapseAll().render().fit();
            }
            return this;
        },

        expandToLevel: function (iLevel) {
            if (this._chart) {
                this._chart.expandAll();
                this._collapseToLevel(iLevel);
                this._chart.fit();
            }
            return this;
        },

        fit: function () {
            if (this._chart) {
                this._chart.fit();
            }
            return this;
        },

        zoomIn: function () {
            if (this._chart) {
                this._chart.zoomIn();
            }
            return this;
        },

        zoomOut: function () {
            if (this._chart) {
                this._chart.zoomOut();
            }
            return this;
        },

        exportSvg: function () {
            if (this._chart) {
                return this._chart.exportSvg();
            }
            return null;
        },

        exportImg: function (options) {
            if (this._chart) {
                this._chart.exportImg(options || { save: true, full: true });
            }
            return this;
        }
    });
});