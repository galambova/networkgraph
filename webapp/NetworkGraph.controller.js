sap.ui.define([
	"sap/ui/model/json/JSONModel",
	"sap/ui/core/mvc/Controller",
	"sap/suite/ui/commons/networkgraph/ActionButton",
	"sap/ui/core/Fragment"
	
], function (JSONModel, Controller, ActionButton, Fragment) { // <-- PŘIDAT 'URLHelper'
	"use strict";

	var GraphController = Controller.extend("sap.suite.ui.commons.sample.NetworkGraphOrgChart.NetworkGraph");

	// Nastavení kořenového uzlu, od kterého se graf začne vykreslovat
	var STARTING_PROFILE = "DA910363B20C1EE8B394A345501815AB";

	GraphController.prototype.onInit = function () {
		this._oModel = new JSONModel(sap.ui.require.toUrl("sap/suite/ui/commons/sample/NetworkGraphOrgChart/graph.json"));
		this.getView().setModel(this._oModel);

		this._graph = this.byId("graph");

		// Po načtení dat nastavíme viditelný "root" grafu
		this._oModel.attachRequestCompleted(function () {
			this._graph.setFocus({
				key: STARTING_PROFILE,
				animation: "smooth"
			});
		}.bind(this));

		// Přidáme tlačítko pro detail do každého uzlu
		this._graph.attachEvent("beforeLayouting", function () {
			this._graph.getNodes().forEach(function (oNode) {
				// Získáme data pro daný uzel
				var oNodeData = oNode.getBindingContext().getObject();
		
				// Robustnější přístup: vždy smažeme a znovu vytvoříme tlačítka,
				// abychom předešli duplikacím při rerenderingu.
				oNode.destroyActionButtons();
		
				// 1. Přidáme tlačítko pro ODKAZ, pokud existuje v datech
				if (oNodeData && oNodeData.link) {
					oNode.addActionButton(new ActionButton({
						title: "Otevřít odkaz",
						icon: "sap-icon://chain-link", // Jiná ikona pro odlišení
						press: function () {
							// Standardní a bezpečný způsob přesměrování v UI5
							sap.m.URLHelper.redirect(oNodeData.link, true);
						}
					}));
				}
				
				// 2. Přidáme tlačítko pro DETAIL, pokud má uzel atributy
				if (oNodeData && oNodeData.attributes && oNodeData.attributes.length > 0) {
					oNode.addActionButton(new ActionButton({
						title: "Detail",
						icon: "sap-icon://detail-view",
						press: function (oEvent) {
							this._openDetail(oNode, oEvent.getParameter("buttonElement"));
						}.bind(this)
					}));
				}
			}, this);
		}.bind(this));
	};

	GraphController.prototype.onExit = function () {
		if (this._oQuickView) {
			this._oQuickView.destroy();
		}
	};
	
	// Funkce pro otevření detailu uzlu (popover)
	GraphController.prototype._openDetail = function (oNode, oButton) {
		var oNodeData = oNode.getBindingContext().getObject();

		// Pokud uzel nemá atributy, neotevíráme detail
		if (!oNodeData.attributes || oNodeData.attributes.length === 0) {
			return;
		}

		if (!this._oQuickView) {
			Fragment.load({
				name: "sap.suite.ui.commons.sample.NetworkGraphOrgChart.TooltipFragment",
				controller: this
			}).then(function (oFragment) {
				this._oQuickView = oFragment;
				this.getView().addDependent(this._oQuickView);
				this._oQuickView.setModel(new JSONModel(oNodeData));
				this._oQuickView.openBy(oButton);
			}.bind(this));
		} else {
			this._oQuickView.setModel(new JSONModel(oNodeData));
			this._oQuickView.openBy(oButton);
		}
	};

	GraphController.prototype.handleClose = function() {
		this._oQuickView.close();
	};

	// Search a suggest funkce zůstávají pro vyhledávání
	GraphController.prototype.search = function (oEvent) {
		var sKey = oEvent.getParameter("key");
		if (sKey) {
			this._graph.setFocus({
				key: sKey,
				animation: "smooth"
			});
		}
	};

	GraphController.prototype.suggest = function (oEvent) {
		var aSuggestionItems = [],
			aNodes = this._oModel.getData().nodes,
			sTerm = oEvent.getParameter("term").toLowerCase();

		aNodes.forEach(function(oNode) {
			if (oNode.title && oNode.title.toLowerCase().indexOf(sTerm) !== -1) {
				aSuggestionItems.push(new sap.ui.core.ListItem({
					key: oNode.id,
					text: oNode.title,
					additionalText: oNode.description
				}));
			}
		});

		oEvent.getSource().setSuggestionItems(aSuggestionItems);
	};

	return GraphController;
});