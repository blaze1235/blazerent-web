
import React from 'react';
import { Product } from '../types';
import { ShoppingCart, Flame } from 'lucide-react';

interface ProductCardProps {
  product: Product;
  onClick: (product: Product) => void;
}

const ProductCard: React.FC<ProductCardProps> = ({ product, onClick }) => {
  return (
    <div 
      onClick={() => onClick(product)}
      className="glass p-3 rounded-3xl group cursor-pointer active:scale-[0.98] transition-all"
    >
      <div className="relative aspect-square overflow-hidden rounded-2xl mb-3">
        <img 
          src={product.icon} 
          alt={product.name} 
          className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
        />
        <div className="absolute top-2 left-2 px-2 py-0.5 glass rounded-full flex items-center gap-1">
          <Flame size={12} className="text-orange-500" />
          <span className="text-[10px] font-bold">Hot</span>
        </div>
      </div>
      
      <div className="space-y-1">
        <h3 className="font-bold text-sm line-clamp-1">{product.name}</h3>
        <p className="text-[10px] text-slate-400 line-clamp-1">{product.description}</p>
        
        <div className="flex items-center justify-between pt-2">
          <div className="flex flex-col">
            <span className="text-xs text-slate-500">From</span>
            <span className="font-bold text-blue-400">${product.price}</span>
          </div>
          <button className="bg-blue-600 p-2 rounded-xl text-white shadow-lg shadow-blue-600/20 active:bg-blue-700">
            <ShoppingCart size={16} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default ProductCard;
