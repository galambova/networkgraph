sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/ui/core/Fragment",
    "sap/m/MessageToast"
], function (Controller, JSONModel, Fragment, MessageToast) {
    "use strict";

    var STARTING_PROFILE = "DA910363B20C1EE8B394A345501815AB";

    return Controller.extend("sap.suite.ui.commons.sample.NetworkGraphOrgChart.NetworkGraph", {

        onInit: function () {
            // Model pro data grafu
            this._oModel = new JSONModel();
            this.getView().setModel(this._oModel);

            // Načtení dat
            this._oModel.loadData(
                sap.ui.require.toUrl("sap/suite/ui/commons/sample/NetworkGraphOrgChart/graph.json")
            ).then(function () {
                // Data načtena, graf se inicializuje automaticky přes binding
            }.bind(this)).catch(function (err) {
                console.error("Chyba při načítání dat:", err);
                MessageToast.show("Nepodařilo se načíst data grafu");
            });

            // Reference na graf
            this._chart = this.byId("orgChart");
        },

        onExit: function () {
            if (this._oDetailPopover) {
                this._oDetailPopover.destroy();
            }
        },

        /**
         * Event handler pro klik na uzel
         */
        onNodeClick: function (oEvent) {
            var oNodeData = oEvent.getParameter("nodeData");
            var oDomRef = oEvent.getParameter("domRef");

            // Otevřeme detail popover, pokud má atributy
            if (oNodeData.attributes && oNodeData.attributes.length > 0) {
                this._openDetailPopover(oNodeData, oDomRef);
            }
        },

        /**
         * Event handler pro expand/collapse uzlu
         */
        onNodeExpand: function (oEvent) {
            var sNodeId = oEvent.getParameter("nodeId");
            var bExpanded = oEvent.getParameter("expanded");
            
            console.log("Uzel " + sNodeId + " byl " + (bExpanded ? "rozbalen" : "sbalen"));
        },

        /**
         * Event handler pro dokončení inicializace grafu
         */
        onChartReady: function () {
            // Focus na výchozí uzel
            if (STARTING_PROFILE) {
                setTimeout(function () {
                    this._chart.focusOnNode(STARTING_PROFILE, true);
                }.bind(this), 500);
            }
        },

        /**
         * Otevře detail popover pro uzel
         */
        _openDetailPopover: function (oNodeData, oDomRef) {
            if (!this._oDetailPopover) {
                Fragment.load({
                    id: this.getView().getId(),
                    name: "sap.suite.ui.commons.sample.NetworkGraphOrgChart.fragment.NodeDetailPopover",
                    controller: this
                }).then(function (oPopover) {
                    this._oDetailPopover = oPopover;
                    this.getView().addDependent(this._oDetailPopover);
                    this._showDetailPopover(oNodeData, oDomRef);
                }.bind(this));
            } else {
                this._showDetailPopover(oNodeData, oDomRef);
            }
        },

        _showDetailPopover: function (oNodeData, oDomRef) {
            // Nastavíme model pro popover
            this._oDetailPopover.setModel(new JSONModel(oNodeData));
            
            // Otevřeme popover
            if (oDomRef) {
                this._oDetailPopover.openBy(oDomRef);
            }
        },

        /**
         * Zavře detail popover
         */
        onCloseDetailPopover: function () {
            if (this._oDetailPopover) {
                this._oDetailPopover.close();
            }
        },

        // === TOOLBAR AKCE ===

        /**
         * Vyhledávání
         */
        onSearch: function (oEvent) {
            var sQuery = oEvent.getParameter("query");
            if (!sQuery) return;

            var aNodes = this._oModel.getProperty("/nodes") || [];
            var oFoundNode = aNodes.find(function (node) {
                return (node.title && node.title.toLowerCase().indexOf(sQuery.toLowerCase()) !== -1) ||
                       (node.description && node.description.toLowerCase().indexOf(sQuery.toLowerCase()) !== -1) ||
                       (node.id && node.id.toLowerCase().indexOf(sQuery.toLowerCase()) !== -1);
            });

            if (oFoundNode) {
                this._chart.focusOnNode(oFoundNode.id, true);
                MessageToast.show("Nalezeno: " + oFoundNode.title);
            } else {
                MessageToast.show("Uzel nenalezen");
            }
        },

        /**
         * Suggest pro vyhledávání
         */
        onSuggest: function (oEvent) {
            var sTerm = oEvent.getParameter("suggestValue").toLowerCase();
            var oSearchField = oEvent.getSource();
            var aNodes = this._oModel.getProperty("/nodes") || [];

            oSearchField.destroySuggestionItems();

            if (sTerm.length < 2) return;

            aNodes.forEach(function (node) {
                if ((node.title && node.title.toLowerCase().indexOf(sTerm) !== -1) ||
                    (node.description && node.description.toLowerCase().indexOf(sTerm) !== -1)) {
                    oSearchField.addSuggestionItem(new sap.m.SuggestionItem({
                        key: node.id,
                        text: node.title,
                        description: node.description
                    }));
                }
            });
        },

        /**
         * Rozbalit vše
         */
        onExpandAll: function () {
            this._chart.expandAll();
        },

        /**
         * Sbalit vše
         */
        onCollapseAll: function () {
            this._chart.collapseAll();
        },

        /**
         * Přizpůsobit zobrazení
         */
        onFit: function () {
            this._chart.fit();
        },

        /**
         * Přiblížit
         */
        onZoomIn: function () {
            this._chart.zoomIn();
        },

        /**
         * Oddálit
         */
        onZoomOut: function () {
            this._chart.zoomOut();
        },

        /**
         * Export jako obrázek
         */
        onExportImage: function () {
            this._chart.exportImg({
                save: true,
                full: true,
                scale: 2
            });
            MessageToast.show("Graf exportován jako PNG");
        },

        /**
         * Rozbalit do určité úrovně
         */
        onExpandToLevel: function (oEvent) {
            var iLevel = parseInt(oEvent.getParameter("selectedItem").getKey(), 10);
            this._chart.expandToLevel(iLevel);
        }
    });
});