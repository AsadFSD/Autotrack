import React, { createContext, useContext, useState } from 'react';

const CustomerContext = createContext();

export const CustomerProvider = ({ children }) => {
  const [selectedCustomer, setSelectedCustomer] = useState(null);

  const selectCustomer = (customer) => {
    // Store only in state, not in sessionStorage for security
    setSelectedCustomer(customer);
  };

  const clearCustomer = () => {
    setSelectedCustomer(null);
  };

  return (
    <CustomerContext.Provider value={{ selectedCustomer, selectCustomer, clearCustomer }}>
      {children}
    </CustomerContext.Provider>
  );
};

export const useSelectedCustomer = () => useContext(CustomerContext);
