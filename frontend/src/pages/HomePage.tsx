import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button, Card, SectionTitle } from '../components/home/ui';
import { useAuth } from '../auth/AuthContext';
import { saveReturnPath } from '../auth/returnPath';
import { firstName } from '../auth/userName';

interface PlaceholderSectionProps {
  title: string;
  description: string;
}

const PlaceholderSection: React.FC<PlaceholderSectionProps> = ({ title, description }) => (
  <Card className="p-6">
    <SectionTitle title={title} />
    <p className="mt-3 text-sm text-gray-500">{description}</p>
  </Card>
);

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const { status, me } = useAuth();
  const name = firstName(me?.user?.full_name ?? me?.name);
  const isGuest = status === 'anonymous';

  const listLeftover = () => {
    if (isGuest) {
      saveReturnPath('/warehouse/new');
      navigate('/welcome');
      return;
    }
    navigate('/warehouse/new');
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
                  Войдите, чтобы управлять площадками и складом.
                </p>
              </>
            ) : (
              <>
                <h1 className="text-[28px] font-bold text-gray-900">Добрый день{name ? `, ${name}` : ''}</h1>
                <p className="mt-1 text-[15px] text-gray-500">
                  Разделы сводки на главной находятся в разработке.
                </p>
              </>
            )}
          </div>
          <div className="flex flex-wrap gap-3">
            {!isGuest && (
              <>
                <Link
                  to="/sites"
                  className="inline-flex h-10 items-center justify-center rounded-xl border border-gray-200 bg-white px-4 text-sm font-medium text-gray-900 hover:bg-gray-50"
                >
                  Мои площадки
                </Link>
                <Link
                  to="/warehouse"
                  className="inline-flex h-10 items-center justify-center rounded-xl border border-gray-200 bg-white px-4 text-sm font-medium text-gray-900 hover:bg-gray-50"
                >
                  Склад
                </Link>
              </>
            )}
            <Button icon="plus" onClick={listLeftover}>
              Добавить позицию
            </Button>
          </div>
        </div>

        <PlaceholderSection
          title="Предложения рядом"
          description="Раздел в разработке — предложения появятся после подключения API продаж."
        />

        {!isGuest && (
          <div className="grid gap-5 md:grid-cols-2">
            <PlaceholderSection
              title="Сводка и аналитика"
              description="Раздел в разработке — показатели появятся после подключения API дашборда."
            />
            <PlaceholderSection
              title="Требуют действия"
              description="Раздел в разработке — список задач и заявок появится после подключения API сделок."
            />
            <PlaceholderSection
              title="Мои продажи"
              description="Раздел в разработке — активные лоты и заявки на вывоз появятся после подключения API продаж."
            />
            <PlaceholderSection
              title="Сделки и доставка"
              description="Раздел в разработке — активные сделки появятся после подключения API заказов."
            />
            <PlaceholderSection
              title="Организации"
              description="Раздел в разработке — данные по организациям появятся после подключения API."
            />
          </div>
        )}
      </div>
    </div>
  );
};
