import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ACTION_ITEMS, OFFERS } from '../data/mockDashboard';
import { StatCards } from '../components/home/StatCards';
import { ActionRequired } from '../components/home/ActionRequired';
import { NearbyOffers } from '../components/home/NearbyOffers';
import { MyLots } from '../components/home/MyLots';
import { Organisations } from '../components/home/Organisations';
import { Charts } from '../components/home/Charts';
import { DealsAndDelivery } from '../components/home/DealsAndDelivery';
import { Button } from '../components/home/ui';
import { useAuth } from '../auth/AuthContext';
import { saveReturnPath } from '../auth/returnPath';
import { firstName } from '../auth/userName';

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const { status, me } = useAuth();
  const name = firstName(me?.user?.full_name ?? me?.name);
  const isGuest = status !== 'authenticated';

  const listLeftover = () => {
    if (isGuest) {
      saveReturnPath('/create-lot');
      navigate('/welcome');
      return;
    }
    navigate('/create-lot');
  };

  return (
    <div className="min-h-screen bg-[#F2F2F7] px-6 py-4">
      <div className="mx-auto max-w-[1786px] flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-4 px-1">
          <div>
            {isGuest ? (
              <>
                <h1 className="text-[28px] font-bold text-gray-900">Остатки стройматериалов рядом</h1>
                <p className="mt-1 text-[15px] text-gray-500">
                  Смотрите открытые предложения на карте. Чтобы выставить лот или купить — войдите.
                </p>
              </>
            ) : (
              <>
                <h1 className="text-[28px] font-bold text-gray-900">Добрый день{name ? `, ${name}` : ''}</h1>
                <p className="mt-1 text-[15px] text-gray-500">
                  {ACTION_ITEMS.length} задачи ждут вашего ответа · {OFFERS.length} новых предложений в радиусе 5 км
                </p>
              </>
            )}
          </div>
          <div className="flex gap-3">
            <Button variant="secondary" icon="search" onClick={() => navigate('/map')}>
              Найти материал рядом
            </Button>
            <Button icon="plus" onClick={listLeftover}>
              Выставить остаток
            </Button>
          </div>
        </div>

        {!isGuest && (
          <>
            <StatCards />
            <ActionRequired />
          </>
        )}
        <NearbyOffers />
        {!isGuest && (
          <>
            <MyLots />
            <Organisations />
            <Charts />
            <DealsAndDelivery />
          </>
        )}
      </div>
    </div>
  );
};
