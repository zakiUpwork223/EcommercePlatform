import React, { Fragment, useEffect, useContext, useState } from "react";
import { useHistory } from "react-router-dom";
import { LayoutContext } from "../layout";
import { subTotal, quantity, totalCost } from "../partials/Mixins";

import { cartListProduct } from "../partials/FetchApi";
import { getBrainTreeToken, getPaymentProcess } from "./FetchApi";
import { fetchData, fetchbrainTree, pay } from "./Action";

import DropIn from "braintree-web-drop-in-react";

const apiURL = process.env.REACT_APP_API_URL;

export const CheckoutComponent = (props) => {
  const history = useHistory();
  const { data, dispatch } = useContext(LayoutContext);

  const [state, setState] = useState({
    address: "",
    phone: "",
    error: false,
    success: false,
    clientToken: null,
    instance: {},
  });

  const [wallet, setWallet] = useState({
    available: typeof window !== "undefined" && typeof window.ethereum !== "undefined",
    account: "",
    chainId: "",
  });
  const [ethPrice, setEthPrice] = useState(null);
  const [loadingPrice, setLoadingPrice] = useState(false);
  const [serverEthAddress, setServerEthAddress] = useState("");

  useEffect(() => {
    fetchData(cartListProduct, dispatch);
    fetchbrainTree(getBrainTreeToken, setState);

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    // Fetch recipient address from backend
    const fetchServerAddress = async () => {
      try {
        const res = await fetch(`${apiURL}/api/crypto/address`);
        const json = await res.json();
        if (json && json.address) setServerEthAddress(json.address);
      } catch (e) {
        // ignore for now
      }
    };
    fetchServerAddress();

    if (wallet.available) {
      const { ethereum } = window;
      const onAccountsChanged = (accounts) => {
        setWallet((w) => ({ ...w, account: accounts && accounts[0] ? accounts[0] : "" }));
      };
      const onChainChanged = (chainId) => {
        setWallet((w) => ({ ...w, chainId }));
      };
      const onDisconnect = () => {
        setWallet((w) => ({ ...w, account: "" }));
      };
      try {
        ethereum.on && ethereum.on("accountsChanged", onAccountsChanged);
        ethereum.on && ethereum.on("chainChanged", onChainChanged);
        ethereum.on && ethereum.on("disconnect", onDisconnect);
      } catch (e) {
        // no-op
      }
      return () => {
        try {
          ethereum.removeListener && ethereum.removeListener("accountsChanged", onAccountsChanged);
          ethereum.removeListener && ethereum.removeListener("chainChanged", onChainChanged);
          ethereum.removeListener && ethereum.removeListener("disconnect", onDisconnect);
        } catch (e) {
          // no-op
        }
      };
    }
  }, [wallet.available]);

  const connectWallet = async () => {
    if (!wallet.available) {
      setState({ ...state, error: "MetaMask not detected. Please install MetaMask." });
      return;
    }
    try {
      const accounts = await window.ethereum.request({ method: "eth_requestAccounts" });
      setWallet((w) => ({ ...w, account: accounts && accounts[0] ? accounts[0] : "" }));
      setState({ ...state, error: false });
    } catch (err) {
      setState({ ...state, error: "Wallet connection was rejected" });
    }
  };

  const fetchEthPrice = async () => {
    try {
      setLoadingPrice(true);
      const res = await fetch(
        "https://api.coingecko.com/api/v3/simple/price?ids=ethereum&vs_currencies=usd"
      );
      const json = await res.json();
      if (json && json.ethereum && typeof json.ethereum.usd !== "undefined") {
        setEthPrice(json.ethereum.usd);
      }
    } catch (e) {
      setState({ ...state, error: "Failed to fetch ETH price" });
    } finally {
      setLoadingPrice(false);
    }
  };

  const copyAddress = async () => {
    try {
      if (serverEthAddress && navigator.clipboard) {
        await navigator.clipboard.writeText(serverEthAddress);
      }
    } catch (e) {
      // ignore
    }
  };

  if (data.loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <svg
          className="w-12 h-12 animate-spin text-gray-600"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
            d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
          ></path>
        </svg>
        Please wait untill finish
      </div>
    );
  }
  return (
    <Fragment>
      <section className="mx-4 mt-20 md:mx-12 md:mt-32 lg:mt-24">
        <div className="text-2xl mx-2">Order</div>
        {/* Product List */}
        <div className="flex flex-col md:flex md:space-x-2 md:flex-row">
          <div className="md:w-1/2">
            <CheckoutProducts products={data.cartProduct} />
          </div>
          <div className="w-full order-first md:order-last md:w-1/2">
            {state.clientToken !== null ? (
              <Fragment>
                <div
                  onBlur={(e) => setState({ ...state, error: false })}
                  className="p-4 md:p-8"
                >
                  {state.error ? (
                    <div className="bg-red-200 py-2 px-4 rounded">
                      {state.error}
                    </div>
                  ) : (
                    ""
                  )}
                  <div className="flex flex-col py-2">
                    <label htmlFor="address" className="pb-2">
                      Dalivery Address
                    </label>
                    <input
                      value={state.address}
                      onChange={(e) =>
                        setState({
                          ...state,
                          address: e.target.value,
                          error: false,
                        })
                      }
                      type="text"
                      id="address"
                      className="border px-4 py-2"
                      placeholder="Address..."
                    />
                  </div>
                  <div className="flex flex-col py-2 mb-2">
                    <label htmlFor="phone" className="pb-2">
                      Phone
                    </label>
                    <input
                      value={state.phone}
                      onChange={(e) =>
                        setState({
                          ...state,
                          phone: e.target.value,
                          error: false,
                        })
                      }
                      type="number"
                      id="phone"
                      className="border px-4 py-2"
                      placeholder="+880"
                    />
                  </div>
              {/* Crypto (MetaMask) Section */}
              <div className="border rounded p-4 mb-4">
                <div className="font-semibold mb-2">Crypto (MetaMask)</div>
                {!wallet.available ? (
                  <div className="bg-yellow-100 text-yellow-800 p-2 rounded text-sm">
                    MetaMask is not installed. Please install MetaMask to pay with crypto.
                  </div>
                ) : (
                  <div className="flex flex-col space-y-2">
                    <button
                      onClick={connectWallet}
                      className="px-4 py-2 text-white font-semibold"
                      style={{ background: "#303031" }}
                    >
                      {wallet.account ? "Wallet Connected" : "Connect Wallet"}
                    </button>
                    {wallet.account ? (
                      <div className="text-sm">
                        Connected: <span className="font-mono">{wallet.account}</span>
                      </div>
                    ) : null}
                    <div className="flex items-center space-x-2">
                      <button
                        onClick={fetchEthPrice}
                        className="px-4 py-2 text-white font-semibold"
                        style={{ background: "#303031" }}
                        disabled={loadingPrice}
                      >
                        {loadingPrice ? "Fetching..." : "Today's ETH Price"}
                      </button>
                      {ethPrice !== null ? (
                        <div className="text-sm">${" "}{ethPrice} USD</div>
                      ) : null}
                    </div>
                    <div className="text-sm">
                      <div className="mb-1 font-medium">Send ETH to this address</div>
                      <div className="flex items-center justify-between border rounded px-2 py-1">
                        <span className="truncate font-mono">{serverEthAddress || "Not configured"}</span>
                        <button
                          onClick={copyAddress}
                          className="px-3 py-1 text-white"
                          style={{ background: "#303031" }}
                          disabled={!serverEthAddress}
                        >
                          Copy
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
                  <DropIn
                    options={{
                      authorization: state.clientToken,
                      paypal: {
                        flow: "vault",
                      },
                    }}
                    onInstance={(instance) => (state.instance = instance)}
                  />
                  <div
                    onClick={(e) =>
                      pay(
                        data,
                        dispatch,
                        state,
                        setState,
                        getPaymentProcess,
                        totalCost,
                        history
                      )
                    }
                    className="w-full px-4 py-2 text-center text-white font-semibold cursor-pointer"
                    style={{ background: "#303031" }}
                  >
                    Pay now
                  </div>
                </div>
              </Fragment>
            ) : (
              <div className="flex items-center justify-center py-12">
                <svg
                  className="w-12 h-12 animate-spin text-gray-600"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                  ></path>
                </svg>
              </div>
            )}
          </div>
        </div>
      </section>
    </Fragment>
  );
};

const CheckoutProducts = ({ products }) => {
  const history = useHistory();

  return (
    <Fragment>
      <div className="grid grid-cols-2 md:grid-cols-1">
        {products !== null && products.length > 0 ? (
          products.map((product, index) => {
            return (
              <div
                key={index}
                className="col-span-1 m-2 md:py-6 md:border-t md:border-b md:my-2 md:mx-0 md:flex md:items-center md:justify-between"
              >
                <div className="md:flex md:items-center md:space-x-4">
                  <img
                    onClick={(e) => history.push(`/products/${product._id}`)}
                    className="cursor-pointer md:h-20 md:w-20 object-cover object-center"
                    src={`${apiURL}/uploads/products/${product.pImages[0]}`}
                    alt="wishListproduct"
                  />
                  <div className="text-lg md:ml-6 truncate">
                    {product.pName}
                  </div>
                  <div className="md:ml-6 font-semibold text-gray-600 text-sm">
                    Price : ${product.pPrice}.00{" "}
                  </div>
                  <div className="md:ml-6 font-semibold text-gray-600 text-sm">
                    Quantitiy : {quantity(product._id)}
                  </div>
                  <div className="font-semibold text-gray-600 text-sm">
                    Subtotal : ${subTotal(product._id, product.pPrice)}.00
                  </div>
                </div>
              </div>
            );
          })
        ) : (
          <div>No product found for checkout</div>
        )}
      </div>
    </Fragment>
  );
};

export default CheckoutProducts;
